import type { BriefField, ChecklistItem, ClientQuestion } from "./types";

export function formatBriefForCopy(
  briefFields: BriefField[],
  checklist: ChecklistItem[],
  unsettledDecisions: string[]
): string {
  const lines: string[] = [];
  lines.push("PROJECT BRIEF (BriefReady)");
  lines.push("=".repeat(32));
  lines.push("");

  for (const field of briefFields) {
    const statusTag = field.isConfirmed ? "" : " [To be confirmed]";
    lines.push(`${field.label}: ${field.value}${field.value === "To be confirmed" ? "" : statusTag}`);
  }

  lines.push("");
  lines.push("DELIVERABLES CHECKLIST");
  lines.push("-".repeat(24));
  for (const item of checklist) {
    const mark = item.checked ? "[x]" : "[ ]";
    const tag = item.status === "Confirmed" ? "Confirmed" : "To be confirmed";
    lines.push(`${mark} ${item.text} (${tag})`);
  }

  if (unsettledDecisions.length > 0) {
    lines.push("");
    lines.push("UNSETTLED DECISIONS");
    lines.push("-".repeat(24));
    for (const d of unsettledDecisions) {
      lines.push(`- ${d}`);
    }
  }

  return lines.join("\n");
}

export function formatQuestionsForCopy(questions: ClientQuestion[]): string {
  const lines: string[] = [];
  lines.push("Thanks for sharing the details! Before we lock in the scope and timeline, could you please clarify a few quick points?");
  lines.push("");

  questions.forEach((q, idx) => {
    lines.push(`${idx + 1}. ${q.question}`);
  });

  lines.push("");
  lines.push("Once these are confirmed, I'll share the final plan and next steps.");
  return lines.join("\n");
}
