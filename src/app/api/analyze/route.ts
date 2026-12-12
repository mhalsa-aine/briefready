import { NextRequest, NextResponse } from "next/server";
import { runFallbackAnalysis } from "@/lib/fallback-analyzer";
import { runGeminiAnalysis } from "@/lib/gemini-analyzer";

const MAX_INPUT_CHARS = 6000;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawInput = typeof body?.text === "string" ? body.text.trim() : "";

    if (!rawInput) {
      return NextResponse.json(
        { error: "Please paste a project request before analyzing." },
        { status: 400 }
      );
    }

    if (rawInput.length > MAX_INPUT_CHARS) {
      return NextResponse.json(
        { error: `Request is too long (max ${MAX_INPUT_CHARS} characters).` },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();

    if (!apiKey) {
      const result = runFallbackAnalysis(rawInput);
      return NextResponse.json({
        result,
        notice: "Running in local rule-based mode (no GEMINI_API_KEY configured).",
      });
    }

    try {
      const result = await runGeminiAnalysis(rawInput, apiKey);
      return NextResponse.json({ result });
    } catch (geminiErr) {
      const rawMsg =
        geminiErr instanceof Error ? geminiErr.message : "Unknown API error";
      const safeMsg = rawMsg.replace(/AIza[0-9A-Za-z_-]+/g, "[REDACTED]").slice(0, 140);
      console.error("Gemini API error, falling back to deterministic analyzer:", safeMsg);
      const result = runFallbackAnalysis(rawInput);
      return NextResponse.json({
        result,
        notice: `Gemini API unavailable (${safeMsg}); used local rule-based fallback so your review still completed.`,
      });
    }
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }
}
