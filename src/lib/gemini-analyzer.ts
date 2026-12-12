import { GoogleGenAI, Type } from "@google/genai";
import type { AnalysisResult } from "./types";
import { verifyAnalysisResult } from "./verifier";

const SYSTEM_INSTRUCTION = `You are BriefReady, a strict project-brief auditor for freelancers and small dev teams.
Your job is to analyze ONE pasted client project request and separate confirmed facts from unclear wording and missing decisions.

CRITICAL RULES:
1. NEVER invent, guess, or assume unstated requirements (do not invent page counts, tech stacks, dates, budgets, or features).
2. For every item marked "Confirmed" or "Unclear", you MUST provide an EXACT verbatim substring copied from the user's pasted input in the "quote" field. Do not paraphrase or alter punctuation.
3. For every item marked "Missing", set "quote" to an empty string "".
4. Extract items across all 5 categories: Deliverables, Features, Constraints, Dates, Responsibilities. If a category is not mentioned at all in the request, add a "Missing" item for it.
5. Flag vague or subjective terms (e.g., "modern", "simple", "clean", "ASAP", "quickly", "later", "premium", "around 15k") in vagueTerms with the exact verbatim term/phrase.
6. In briefFields, ONLY populate confirmed facts; for anything unconfirmed or missing, set value to "To be confirmed" and isConfirmed to false.
7. In checklist, create actionable deliverables/tasks; mark unconfirmed items as "To be confirmed".
8. In questions, provide 4 to 6 short, polite, prioritized (High/Medium/Low) questions ready for the user to copy and send to the client.`;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          category: {
            type: Type.STRING,
            enum: [
              "Deliverables",
              "Features",
              "Constraints",
              "Dates",
              "Responsibilities",
            ],
          },
          title: { type: Type.STRING },
          detail: { type: Type.STRING },
          status: {
            type: Type.STRING,
            enum: ["Confirmed", "Unclear", "Missing"],
          },
          quote: { type: Type.STRING },
        },
        required: ["id", "category", "title", "detail", "status", "quote"],
      },
    },
    vagueTerms: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          term: { type: Type.STRING },
          quote: { type: Type.STRING },
          whyUnclear: { type: Type.STRING },
        },
        required: ["term", "quote", "whyUnclear"],
      },
    },
    unsettledDecisions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    briefFields: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          label: { type: Type.STRING },
          value: { type: Type.STRING },
          isConfirmed: { type: Type.BOOLEAN },
        },
        required: ["id", "label", "value", "isConfirmed"],
      },
    },
    checklist: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          text: { type: Type.STRING },
          status: {
            type: Type.STRING,
            enum: ["Confirmed", "To be confirmed"],
          },
          checked: { type: Type.BOOLEAN },
          quote: { type: Type.STRING },
        },
        required: ["id", "text", "status", "checked", "quote"],
      },
    },
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          priority: {
            type: Type.STRING,
            enum: ["High", "Medium", "Low"],
          },
          question: { type: Type.STRING },
          reason: { type: Type.STRING },
        },
        required: ["id", "priority", "question", "reason"],
      },
    },
  },
  required: [
    "summary",
    "items",
    "vagueTerms",
    "unsettledDecisions",
    "briefFields",
    "checklist",
    "questions",
  ],
};

export async function runGeminiAnalysis(
  rawInput: string,
  apiKey: string
): Promise<AnalysisResult> {
  const ai = new GoogleGenAI({ apiKey });
  const models = ["gemini-3.8-flash", "gemini-flash-latest", "gemini-2.5-flash"];
  let responseText: string | undefined;
  let lastError: unknown;

  for (const model of models) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: `Analyze this pasted client project request:\n\n"""\n${rawInput}\n"""`,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: "application/json",
          responseSchema: RESPONSE_SCHEMA,
          temperature: 0.1,
        },
      });
      if (response.text) {
        responseText = response.text;
        break;
      }
    } catch (err) {
      lastError = err;
    }
  }

  if (!responseText) {
    throw lastError instanceof Error
      ? lastError
      : new Error("Empty response from Gemini API.");
  }

  const parsed = JSON.parse(responseText);

  return verifyAnalysisResult(rawInput, {
    mode: "gemini",
    summary: parsed.summary ?? "Brief audit complete.",
    items: (parsed.items ?? []).map((item: Record<string, unknown>, idx: number) => ({
      id: String(item.id || `item-${idx + 1}`),
      category: item.category,
      title: String(item.title || ""),
      detail: String(item.detail || ""),
      status: item.status,
      quote: item.quote ? String(item.quote) : null,
      span: null,
      verified: false,
    })),
    vagueTerms: (parsed.vagueTerms ?? []).map((v: Record<string, unknown>) => ({
      term: String(v.term || ""),
      quote: String(v.quote || v.term || ""),
      span: null,
      whyUnclear: String(v.whyUnclear || "Needs clarification."),
      source: "ai" as const,
    })),
    unsettledDecisions: Array.isArray(parsed.unsettledDecisions)
      ? parsed.unsettledDecisions.map(String)
      : [],
    briefFields: (parsed.briefFields ?? []).map((bf: Record<string, unknown>, idx: number) => ({
      id: String(bf.id || `bf-${idx + 1}`),
      label: String(bf.label || "Field"),
      value: bf.isConfirmed ? String(bf.value || "To be confirmed") : "To be confirmed",
      isConfirmed: Boolean(bf.isConfirmed),
    })),
    checklist: (parsed.checklist ?? []).map((c: Record<string, unknown>, idx: number) => ({
      id: String(c.id || `chk-${idx + 1}`),
      text: String(c.text || ""),
      status: c.status === "Confirmed" ? "Confirmed" : "To be confirmed",
      checked: false,
      quote: c.quote ? String(c.quote) : null,
    })),
    questions: (parsed.questions ?? []).map((q: Record<string, unknown>, idx: number) => ({
      id: String(q.id || `q-${idx + 1}`),
      priority: q.priority === "High" || q.priority === "Low" ? q.priority : "Medium",
      question: String(q.question || ""),
      reason: String(q.reason || ""),
    })),
  });
}
