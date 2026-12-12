# BriefReady — Project Brief Review

Built by **Team AXON** (Solo Participant: **Mhalsa Padmakumar**) for **CodeEnCoders (Round 2)**.

BriefReady turns vague client project requests (from WhatsApp, email, or DMs) into clear, quote-backed briefs—separating **Confirmed** requirements from **Unclear** wording and **Missing** decisions without inventing assumptions.

## Key Features
- **Dual-Pane Workspace:** Original pasted request stays visible on the left with interactive phrase highlighting; structured audit, editable brief, and client questions appear on the right.
- **5-Bucket Requirement Extraction:** Deliverables, Features, Constraints, Dates, and Responsibilities labeled as `Confirmed`, `Unclear`, or `Missing` with verbatim quotes.
- **Deterministic Citation Verifier (Improvement 1):** Post-processes AI output in TypeScript to verify every quoted phrase exists verbatim in the original text. Unverified claims are automatically downgraded from `Confirmed` to `Unclear`.
- **Interactive Side-by-Side Highlighting (Improvement 2):** Clicking any requirement or flagged vague term highlights its exact span in the original request.
- **Editable Brief & 1-Click Copy (Improvement 3):** Generates an inline-editable brief and deliverables checklist (leaving unresolved fields as `To be confirmed`) plus a prioritized list of client questions ready to copy and send.

## Tech Stack & External Services
- **Framework:** Next.js (App Router), TypeScript, Tailwind CSS
- **AI Extraction:** Google Gemini API (`gemini-2.5-flash`) via `@google/genai` using JSON Schema Structured Outputs
- **Verification:** Custom TypeScript substring verifier & vague-term detector (`src/lib/verifier.ts`)
- **Fallback Reliability:** Built-in deterministic rule-based analyzer (`src/lib/fallback-analyzer.ts`) if `GEMINI_API_KEY` is unavailable
- **Persistence:** Browser `localStorage` (zero server-side storage of client messages)

## Running Locally
```bash
npm install
cp .env.example .env.local # Add your GEMINI_API_KEY (optional; fallback works without it)
npm run dev
```

## Running Tests
```bash
npm test
```

## Solo Contribution & Disclosure
All product design, UI, backend API route, verification logic, testing, and deployment were completed by **Mhalsa Padmakumar (Team AXON)** with transparent AI coding assistance per CodeEnCoders Submission Integrity rules.
