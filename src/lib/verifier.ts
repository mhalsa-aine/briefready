import type {
  AnalysisResult,
  ExtractedItem,
  TextSpan,
  VagueTermFlag,
} from "./types";

interface VagueRule {
  pattern: RegExp;
  whyUnclear: string;
}

const VAGUE_TERM_RULES: VagueRule[] = [
  {
    pattern: /\bmodern\b/gi,
    whyUnclear: "Subjective visual style; needs layout, color, or reference site examples.",
  },
  {
    pattern: /\bsimple\b/gi,
    whyUnclear: "Ambiguous scope; could mean 1 page or minimal features.",
  },
  {
    pattern: /\bclean\b/gi,
    whyUnclear: "Subjective design preference without specific visual criteria.",
  },
  {
    pattern: /\bpremium\b/gi,
    whyUnclear: "Subjective quality term; needs concrete design and interaction expectations.",
  },
  {
    pattern: /\bsleek\b/gi,
    whyUnclear: "Subjective design adjective; needs visual references.",
  },
  {
    pattern: /\bquickly\b/gi,
    whyUnclear: "No target launch date or turnaround window specified.",
  },
  {
    pattern: /\basap\b/gi,
    whyUnclear: "Urgency stated without an actual calendar deadline.",
  },
  {
    pattern: /\bsoon\b/gi,
    whyUnclear: "Elastic timeframe; needs a specific target date.",
  },
  {
    pattern: /\blater\b/gi,
    whyUnclear: "No deadline for when the client will deliver these assets.",
  },
  {
    pattern: /\bfast\b/gi,
    whyUnclear: "Unclear whether this refers to delivery speed or site performance.",
  },
  {
    pattern: /\buser[- ]friendly\b/gi,
    whyUnclear: "General UX goal without concrete user flows or accessibility criteria.",
  },
  {
    pattern: /\bbasic\b/gi,
    whyUnclear: "Does not define which features are included vs. excluded.",
  },
  {
    pattern: /\bnice\b/gi,
    whyUnclear: "Subjective adjective with no measurable design criteria.",
  },
  {
    pattern: /\btight\b/gi,
    whyUnclear: "Implies a budget or timeline limit without stating an exact number.",
  },
  {
    pattern: /\baround\s+\d+[kK]?\b/gi,
    whyUnclear: "Approximate figure; needs confirmation on fixed cap vs. flexible range.",
  },
  {
    pattern: /\bif possible\b/gi,
    whyUnclear: "Soft constraint; unclear if this date or requirement is hard or flexible.",
  },
  {
    pattern: /\blike\s+[A-Z][a-zA-Z0-9]+\b/g,
    whyUnclear: "Brand comparison is too broad; needs clarity on which specific features to mirror.",
  },
];

/**
 * Locates a quoted phrase inside `rawInput`, returning exact character indices.
 * Tries exact match, case-insensitive match, then whitespace-normalized match.
 */
export function findQuoteSpan(rawInput: string, quote: string | null | undefined): TextSpan | null {
  if (!rawInput || !quote) return null;
  const trimmed = quote.trim().replace(/^["']|["']$/g, "");
  if (trimmed.length < 2) return null;

  // 1. Exact verbatim match
  const exactIdx = rawInput.indexOf(trimmed);
  if (exactIdx !== -1) {
    return { start: exactIdx, end: exactIdx + trimmed.length };
  }

  // 2. Case-insensitive match
  const lowerIdx = rawInput.toLowerCase().indexOf(trimmed.toLowerCase());
  if (lowerIdx !== -1) {
    return { start: lowerIdx, end: lowerIdx + trimmed.length };
  }

  // 3. Whitespace-normalized match mapped back to original indices
  const normChars: string[] = [];
  const origIndices: number[] = [];
  let prevSpace = false;

  for (let i = 0; i < rawInput.length; i++) {
    const ch = rawInput[i];
    if (/\s/.test(ch)) {
      if (!prevSpace && normChars.length > 0) {
        normChars.push(" ");
        origIndices.push(i);
      }
      prevSpace = true;
    } else {
      normChars.push(ch.toLowerCase());
      origIndices.push(i);
      prevSpace = false;
    }
  }

  const normInput = normChars.join("");
  const normQuote = trimmed.replace(/\s+/g, " ").toLowerCase();
  const normIdx = normInput.indexOf(normQuote);

  if (normIdx !== -1) {
    const start = origIndices[normIdx];
    const lastNormPos = normIdx + normQuote.length - 1;
    const end = origIndices[lastNormPos] + 1;
    if (start !== undefined && end !== undefined && end > start) {
      return { start, end };
    }
  }

  return null;
}

/**
 * Deterministic scan for common vague terms in client requests.
 */
export function detectVagueTermsDeterministically(rawInput: string): VagueTermFlag[] {
  const found: VagueTermFlag[] = [];
  const seenSpans = new Set<string>();

  for (const rule of VAGUE_TERM_RULES) {
    const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
    let match: RegExpExecArray | null;
    while ((match = regex.exec(rawInput)) !== null) {
      const start = match.index;
      const end = start + match[0].length;
      const key = `${start}:${end}`;
      if (!seenSpans.has(key)) {
        seenSpans.add(key);
        found.push({
          term: match[0],
          quote: rawInput.slice(start, end),
          span: { start, end },
          whyUnclear: rule.whyUnclear,
          source: "deterministic",
        });
      }
    }
  }

  return found.sort((a, b) => (a.span?.start ?? 0) - (b.span?.start ?? 0));
}

/**
 * Post-processes AI or fallback output to enforce verbatim quote grounding.
 * Any Confirmed item whose quote cannot be matched in `rawInput` is downgraded to Unclear.
 */
export function verifyAnalysisResult(
  rawInput: string,
  draft: Omit<AnalysisResult, "rawInput" | "verificationStats">
): AnalysisResult {
  let totalQuoted = 0;
  let verifiedCount = 0;
  let downgradedCount = 0;

  const verifiedItems: ExtractedItem[] = draft.items.map((item) => {
    if (item.status === "Missing") {
      return {
        ...item,
        quote: null,
        span: null,
        verified: true,
      };
    }

    totalQuoted++;
    const span = findQuoteSpan(rawInput, item.quote);

    if (span) {
      verifiedCount++;
      return {
        ...item,
        quote: rawInput.slice(span.start, span.end),
        span,
        verified: true,
      };
    }

    // Quote was hallucinated or paraphrased: never show as Confirmed
    if (item.status === "Confirmed") {
      downgradedCount++;
      return {
        ...item,
        status: "Unclear",
        span: null,
        verified: false,
        verificationNote:
          "Downgraded from Confirmed: quoted phrase could not be verified verbatim in the original text.",
      };
    }

    return {
      ...item,
      span: null,
      verified: false,
      verificationNote: "Source phrase could not be matched verbatim in the original text.",
    };
  });

  // Merge AI-flagged vague terms with deterministic vague terms (deduped by span)
  const deterministicFlags = detectVagueTermsDeterministically(rawInput);
  const mergedVague: VagueTermFlag[] = [...deterministicFlags];
  const existingKeys = new Set(
    deterministicFlags.map((f) => (f.span ? `${f.span.start}:${f.span.end}` : f.term.toLowerCase()))
  );

  for (const aiFlag of draft.vagueTerms) {
    const span = findQuoteSpan(rawInput, aiFlag.quote || aiFlag.term);
    const key = span ? `${span.start}:${span.end}` : aiFlag.term.toLowerCase();
    if (!existingKeys.has(key)) {
      existingKeys.add(key);
      mergedVague.push({
        ...aiFlag,
        quote: span ? rawInput.slice(span.start, span.end) : aiFlag.quote || aiFlag.term,
        span,
        source: "ai",
      });
    }
  }

  // Verify checklist items that claim Confirmed status have a valid verbatim quote
  const verifiedChecklist = draft.checklist.map((chk) => {
    if (chk.status !== "Confirmed") return chk;
    const span = findQuoteSpan(rawInput, chk.quote);
    if (!span) {
      return {
        ...chk,
        status: "To be confirmed" as const,
        quote: null,
      };
    }
    return {
      ...chk,
      quote: rawInput.slice(span.start, span.end),
    };
  });

  return {
    ...draft,
    rawInput,
    items: verifiedItems,
    vagueTerms: mergedVague,
    checklist: verifiedChecklist,
    verificationStats: {
      totalQuoted,
      verifiedCount,
      downgradedCount,
    },
  };
}
