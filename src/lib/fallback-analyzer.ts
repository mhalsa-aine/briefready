import type {
  AnalysisResult,
  BriefField,
  ChecklistItem,
  ClientQuestion,
  ExtractedItem,
} from "./types";
import { detectVagueTermsDeterministically, verifyAnalysisResult } from "./verifier";

function extractSentences(rawInput: string): string[] {
  return rawInput
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Deterministic rule-based analyzer used when GEMINI_API_KEY is absent or unavailable.
 * Never invents requirements; only quotes sentences that match explicit patterns.
 */
export function runFallbackAnalysis(rawInput: string): AnalysisResult {
  const sentences = extractSentences(rawInput);
  const vagueFlags = detectVagueTermsDeterministically(rawInput);
  const items: ExtractedItem[] = [];
  const checklist: ChecklistItem[] = [];
  const unsettledDecisions: string[] = [];
  const questions: ClientQuestion[] = [];

  let itemIdx = 1;
  const nextId = (prefix: string) => `${prefix}-${itemIdx++}`;

  // 1. Deliverables detection
  const deliverableMatch = rawInput.match(
    /\b(website|web\s*app|site|landing\s*page|portfolio|online\s*store|store|app|dashboard|redesign)\b/i
  );
  if (deliverableMatch) {
    const matchedSentence =
      sentences.find((s) => s.toLowerCase().includes(deliverableMatch[0].toLowerCase())) ??
      deliverableMatch[0];
    const hasVague = vagueFlags.some((v) =>
      matchedSentence.toLowerCase().includes(v.term.toLowerCase())
    );
    items.push({
      id: nextId("item"),
      category: "Deliverables",
      title: `Primary deliverable: ${deliverableMatch[0]}`,
      detail: hasVague
        ? "Deliverable type is mentioned, but visual style or scope is described with vague terms."
        : "Core deliverable type is explicitly stated.",
      status: hasVague ? "Unclear" : "Confirmed",
      quote: matchedSentence,
      span: null,
      verified: false,
    });
    checklist.push({
      id: nextId("chk"),
      text: `Build ${deliverableMatch[0]}`,
      status: hasVague ? "To be confirmed" : "Confirmed",
      checked: false,
      quote: matchedSentence,
    });
  } else {
    items.push({
      id: nextId("item"),
      category: "Deliverables",
      title: "Deliverable type not specified",
      detail: "The request does not state what final product or platform is expected.",
      status: "Missing",
      quote: null,
      span: null,
      verified: true,
    });
  }

  // 2. Features detection
  const featureKeywords = [
    "menu",
    "order form",
    "contact form",
    "contact page",
    "blog",
    "upi",
    "payment",
    "payments",
    "size filters",
    "whatsapp order updates",
    "login",
    "booking",
    "cart",
    "search",
  ];
  const matchedFeatures = featureKeywords.filter((kw) =>
    rawInput.toLowerCase().includes(kw)
  );

  if (matchedFeatures.length > 0) {
    for (const feat of matchedFeatures) {
      const sentence =
        sentences.find((s) => s.toLowerCase().includes(feat)) ?? feat;
      items.push({
        id: nextId("item"),
        category: "Features",
        title: `Requested feature: ${feat}`,
        detail: "Explicitly mentioned in the client's message.",
        status: "Confirmed",
        quote: sentence,
        span: null,
        verified: false,
      });
      checklist.push({
        id: nextId("chk"),
        text: `Implement ${feat}`,
        status: "Confirmed",
        checked: false,
        quote: sentence,
      });
    }
  } else {
    items.push({
      id: nextId("item"),
      category: "Features",
      title: "Specific features & pages",
      detail: "No concrete pages, user flows, or functional features are listed.",
      status: "Missing",
      quote: null,
      span: null,
      verified: true,
    });
    unsettledDecisions.push("Exact list of pages and core features required.");
    questions.push({
      id: nextId("q"),
      priority: "High",
      question: "Which specific pages and features do you need included in the first version?",
      reason: "No concrete pages or features were stated in the request.",
    });
  }

  // 3. Constraints / Budget
  const budgetMatch = rawInput.match(/(?:budget[^.!?\n]*|\b\d+[kK]\s*(?:INR|USD|\$|Rs)?\b)/i);
  if (budgetMatch) {
    const isApprox = /\b(around|approx|roughly|tight)\b/i.test(rawInput);
    items.push({
      id: nextId("item"),
      category: "Constraints",
      title: "Budget / constraint mentioned",
      detail: isApprox
        ? "Budget figure is approximate and needs confirmation."
        : "Budget constraint is stated.",
      status: isApprox ? "Unclear" : "Confirmed",
      quote: budgetMatch[0],
      span: null,
      verified: false,
    });
  } else {
    items.push({
      id: nextId("item"),
      category: "Constraints",
      title: "Budget & technical constraints",
      detail: "No budget range, hosting preference, or platform constraint is mentioned.",
      status: "Missing",
      quote: null,
      span: null,
      verified: true,
    });
    unsettledDecisions.push("Approved budget range and hosting/domain constraints.");
  }

  // 4. Dates / Timeline
  const dateMatch = rawInput.match(
    /\b(\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|next\s+week|friday|monday|quickly|asap|soon|before\s+[^.!?\n]+)\b/i
  );
  if (dateMatch) {
    const isVagueDate = /\b(quickly|asap|soon|if possible|before\s+the)\b/i.test(
      rawInput
    );
    items.push({
      id: nextId("item"),
      category: "Dates",
      title: "Timeline / launch expectation",
      detail: isVagueDate
        ? "Urgency is mentioned without a firm calendar launch date."
        : "Target timeline is stated.",
      status: isVagueDate ? "Unclear" : "Confirmed",
      quote: dateMatch[0],
      span: null,
      verified: false,
    });
    if (isVagueDate) {
      unsettledDecisions.push("Exact target launch date.");
      questions.push({
        id: nextId("q"),
        priority: "High",
        question: "What exact calendar date do you need the project live?",
        reason: `The request uses "${dateMatch[0]}" without a firm deadline.`,
      });
    }
  } else {
    items.push({
      id: nextId("item"),
      category: "Dates",
      title: "Target launch date & milestones",
      detail: "No deadline or milestone schedule was provided.",
      status: "Missing",
      quote: null,
      span: null,
      verified: true,
    });
    unsettledDecisions.push("Target launch date and review milestones.");
    questions.push({
      id: nextId("q"),
      priority: "High",
      question: "What is your target launch date or deadline for this project?",
      reason: "No timeline or launch date was mentioned.",
    });
  }

  // 5. Responsibilities
  const respMatch = rawInput.match(
    /\b(we will send [^.!?\n]+|i will write [^.!?\n]+|already have [^.!?\n]+|our team has [^.!?\n]+)\b/i
  );
  if (respMatch) {
    const isLater = /\blater\b/i.test(respMatch[0]);
    items.push({
      id: nextId("item"),
      category: "Responsibilities",
      title: "Client-supplied assets / content",
      detail: isLater
        ? "Client plans to send assets, but no delivery date is given."
        : "Client responsibility for content/assets is stated.",
      status: isLater ? "Unclear" : "Confirmed",
      quote: respMatch[0],
      span: null,
      verified: false,
    });
  } else {
    items.push({
      id: nextId("item"),
      category: "Responsibilities",
      title: "Content, images & domain ownership",
      detail: "Unclear who will write copy, supply images, or manage domain/hosting.",
      status: "Missing",
      quote: null,
      span: null,
      verified: true,
    });
    unsettledDecisions.push("Who provides text copy, images, and domain/hosting.");
    questions.push({
      id: nextId("q"),
      priority: "Medium",
      question: "Will you provide the text copy and images, or should I handle those?",
      reason: "Content and asset ownership was not specified.",
    });
  }

  // Additional standard unsettled decisions
  unsettledDecisions.push("Definition of done (deployment, mobile testing, post-launch edits).");
  if (rawInput.toLowerCase().includes("order form")) {
    unsettledDecisions.push("Whether the order form collects online payments or only sends an inquiry.");
    questions.unshift({
      id: nextId("q"),
      priority: "High",
      question: "Should the order form collect online payments, or just send an email/WhatsApp inquiry?",
      reason: "Payment integration changes scope, timeline, and cost significantly.",
    });
  }

  if (vagueFlags.length > 0) {
    questions.push({
      id: nextId("q"),
      priority: "Medium",
      question: `Could you share 1–2 example websites you like so I know what "${vagueFlags[0].term}" means to you?`,
      reason: `Subjective design/scope terms (${vagueFlags.map((v) => `"${v.term}"`).join(", ")}) need concrete examples.`,
    });
  }

  questions.push({
    id: nextId("q"),
    priority: "Low",
    question: "Do you already have a domain and hosting set up, and what counts as finished for launch?",
    reason: "Clarifies deployment responsibilities and definition of done.",
  });

  const confirmedDeliverable = items.find(
    (i) => i.category === "Deliverables" && i.status === "Confirmed"
  );
  const confirmedFeatures = items.filter(
    (i) => i.category === "Features" && i.status === "Confirmed"
  );
  const confirmedDate = items.find(
    (i) => i.category === "Dates" && i.status === "Confirmed"
  );
  const confirmedResp = items.find(
    (i) => i.category === "Responsibilities" && i.status === "Confirmed"
  );

  const briefFields: BriefField[] = [
    {
      id: "bf-deliverable",
      label: "Project / Deliverable",
      value: confirmedDeliverable ? confirmedDeliverable.title.replace("Primary deliverable: ", "") : "To be confirmed",
      isConfirmed: Boolean(confirmedDeliverable),
    },
    {
      id: "bf-pages",
      label: "Pages & Scope",
      value: "To be confirmed",
      isConfirmed: false,
    },
    {
      id: "bf-features",
      label: "Confirmed Features",
      value:
        confirmedFeatures.length > 0
          ? confirmedFeatures.map((f) => f.title.replace("Requested feature: ", "")).join(", ")
          : "To be confirmed",
      isConfirmed: confirmedFeatures.length > 0,
    },
    {
      id: "bf-timeline",
      label: "Target Launch Date",
      value: confirmedDate?.quote ?? "To be confirmed",
      isConfirmed: Boolean(confirmedDate),
    },
    {
      id: "bf-content",
      label: "Content & Assets Ownership",
      value: confirmedResp?.quote ?? "To be confirmed",
      isConfirmed: Boolean(confirmedResp),
    },
    {
      id: "bf-done",
      label: "Definition of Done",
      value: "To be confirmed",
      isConfirmed: false,
    },
  ];

  if (checklist.length === 0) {
    checklist.push({
      id: "chk-tbc-1",
      text: "Confirm deliverables, pages, and core features with client",
      status: "To be confirmed",
      checked: false,
      quote: null,
    });
  } else {
    checklist.push({
      id: "chk-tbc-pages",
      text: "Confirm exact page count and definition of done",
      status: "To be confirmed",
      checked: false,
      quote: null,
    });
  }

  return verifyAnalysisResult(rawInput, {
    mode: "fallback",
    summary:
      "Analyzed using local rule-based fallback (add GEMINI_API_KEY for full AI extraction). Only verbatim matches are marked Confirmed.",
    items,
    vagueTerms: vagueFlags,
    unsettledDecisions,
    briefFields,
    checklist,
    questions: questions.slice(0, 6),
  });
}
