export type RequirementStatus = "Confirmed" | "Unclear" | "Missing";

export type RequirementCategory =
  | "Deliverables"
  | "Features"
  | "Constraints"
  | "Dates"
  | "Responsibilities";

export interface TextSpan {
  start: number;
  end: number;
}

export interface ExtractedItem {
  id: string;
  category: RequirementCategory;
  title: string;
  detail: string;
  status: RequirementStatus;
  quote: string | null;
  span: TextSpan | null;
  verified: boolean;
  verificationNote?: string;
}

export interface VagueTermFlag {
  term: string;
  quote: string;
  span: TextSpan | null;
  whyUnclear: string;
  source: "ai" | "deterministic";
}

export interface BriefField {
  id: string;
  label: string;
  value: string;
  isConfirmed: boolean;
}

export interface ChecklistItem {
  id: string;
  text: string;
  status: "Confirmed" | "To be confirmed";
  checked: boolean;
  quote: string | null;
}

export interface ClientQuestion {
  id: string;
  priority: "High" | "Medium" | "Low";
  question: string;
  reason: string;
}

export interface VerificationStats {
  totalQuoted: number;
  verifiedCount: number;
  downgradedCount: number;
}

export interface AnalysisResult {
  rawInput: string;
  mode: "gemini" | "fallback";
  summary: string;
  items: ExtractedItem[];
  vagueTerms: VagueTermFlag[];
  unsettledDecisions: string[];
  briefFields: BriefField[];
  checklist: ChecklistItem[];
  questions: ClientQuestion[];
  verificationStats: VerificationStats;
}
