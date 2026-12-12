"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  Edit3,
  FileText,
  HelpCircle,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import { formatBriefForCopy, formatQuestionsForCopy } from "@/lib/export-utils";
import { SAMPLE_REQUESTS } from "@/lib/samples";
import type {
  AnalysisResult,
  BriefField,
  ChecklistItem,
  ClientQuestion,
  RequirementStatus,
  TextSpan,
} from "@/lib/types";
import { HighlightedRequest } from "./HighlightedRequest";

const STORAGE_KEY = "briefready_workspace_v1";

type RightTab = "audit" | "brief" | "questions";
type StatusFilter = "All" | RequirementStatus;

export function BriefReadyWorkspace() {
  const [inputText, setInputText] = useState<string>(SAMPLE_REQUESTS[0].text);
  const [isEditingInput, setIsEditingInput] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [briefFields, setBriefFields] = useState<BriefField[]>([]);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [questions, setQuestions] = useState<ClientQuestion[]>([]);

  const [activeTab, setActiveTab] = useState<RightTab>("audit");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");
  const [activeSpan, setActiveSpan] = useState<TextSpan | null>(null);
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<"brief" | "questions" | null>(null);

  // Restore saved session from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved);
      if (typeof parsed.inputText === "string") setInputText(parsed.inputText);
      if (parsed.analysis) {
        setAnalysis(parsed.analysis);
        setBriefFields(parsed.briefFields ?? parsed.analysis.briefFields ?? []);
        setChecklist(parsed.checklist ?? parsed.analysis.checklist ?? []);
        setQuestions(parsed.questions ?? parsed.analysis.questions ?? []);
        setIsEditingInput(false);
      }
    } catch {
      // Ignore malformed localStorage
    }
  }, []);

  // Persist edits to localStorage
  useEffect(() => {
    if (!analysis) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          inputText,
          analysis,
          briefFields,
          checklist,
          questions,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [inputText, analysis, briefFields, checklist, questions]);

  async function handleAnalyze(textOverride?: string) {
    const textToAnalyze = (textOverride ?? inputText).trim();
    if (!textToAnalyze) {
      setError("Please paste a project request first.");
      return;
    }

    setIsLoading(true);
    setError(null);
    setNotice(null);
    setActiveSpan(null);
    setActiveItemId(null);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: textToAnalyze }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to analyze request.");
        return;
      }

      const result: AnalysisResult = data.result;
      setAnalysis(result);
      setBriefFields(result.briefFields);
      setChecklist(result.checklist);
      setQuestions(result.questions);
      setNotice(data.notice ?? null);
      setIsEditingInput(false);
      setActiveTab("audit");
      setStatusFilter("All");
    } catch {
      setError("Network error while analyzing. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  function handleReset() {
    setInputText("");
    setAnalysis(null);
    setBriefFields([]);
    setChecklist([]);
    setQuestions([]);
    setActiveSpan(null);
    setActiveItemId(null);
    setError(null);
    setNotice(null);
    setIsEditingInput(true);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  async function handleCopy(type: "brief" | "questions") {
    const text =
      type === "brief"
        ? formatBriefForCopy(briefFields, checklist, analysis?.unsettledDecisions ?? [])
        : formatQuestionsForCopy(questions);

    await navigator.clipboard.writeText(text);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2000);
  }

  function handleDownloadBrief() {
    const text = formatBriefForCopy(
      briefFields,
      checklist,
      analysis?.unsettledDecisions ?? []
    );
    const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "briefready-project-brief.md";
    a.click();
    URL.revokeObjectURL(url);
  }

  const confirmedCount = analysis?.items.filter((i) => i.status === "Confirmed").length ?? 0;
  const unclearCount = analysis?.items.filter((i) => i.status === "Unclear").length ?? 0;
  const missingCount = analysis?.items.filter((i) => i.status === "Missing").length ?? 0;

  const filteredItems =
    analysis?.items.filter((item) =>
      statusFilter === "All" ? true : item.status === statusFilter
    ) ?? [];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-slate-900">
                  BriefReady
                </h1>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                  Team AXON
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Quote-backed project brief review — no silent assumptions
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500 mr-1">Samples:</span>
            {SAMPLE_REQUESTS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => {
                  setInputText(sample.text);
                  setIsEditingInput(true);
                  setActiveSpan(null);
                  setError(null);
                }}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition cursor-pointer"
              >
                {sample.label}
              </button>
            ))}
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              title="Clear workspace"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6">
        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
            <XCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* LEFT PANE: Original Client Request */}
          <section className="lg:col-span-5 flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  1. Original Client Request
                </h2>
                <p className="text-xs text-slate-500">
                  {isEditingInput
                    ? "Paste one raw message from WhatsApp, email, or DM."
                    : "Click any quote on the right to highlight it here."}
                </p>
              </div>
              {analysis && !isEditingInput && (
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingInput(true);
                    setActiveSpan(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit Text
                </button>
              )}
            </div>

            {isEditingInput || !analysis ? (
              <div className="flex flex-1 flex-col gap-3">
                <textarea
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  rows={10}
                  maxLength={6000}
                  placeholder="Paste a client request here, e.g. 'Hi, we need a modern website for our bakery quickly...'"
                  className="w-full flex-1 rounded-lg border border-slate-300 bg-white p-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                />
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>{inputText.length} / 6000 chars</span>
                  <button
                    type="button"
                    disabled={isLoading || !inputText.trim()}
                    onClick={() => handleAnalyze()}
                    className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition cursor-pointer"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Auditing Request...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        Review Request
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col gap-3">
                <HighlightedRequest
                  rawInput={analysis.rawInput}
                  activeSpan={activeSpan}
                  vagueTerms={analysis.vagueTerms}
                />

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                      <ShieldCheck className="h-4 w-4 text-emerald-600" />
                      Citation Verification
                    </span>
                    <span className="rounded bg-white px-2 py-0.5 font-medium text-slate-700 border border-slate-200">
                      {analysis.mode === "gemini" ? "Gemini 2.5 Flash" : "Rule-Based Fallback"}
                    </span>
                  </div>
                  <p>
                    <strong>{analysis.verificationStats.verifiedCount}</strong> of{" "}
                    <strong>{analysis.verificationStats.totalQuoted}</strong> quoted items
                    verified word-for-word in the original text.
                    {analysis.verificationStats.downgradedCount > 0 && (
                      <span className="text-amber-700">
                        {" "}
                        ({analysis.verificationStats.downgradedCount} unverified claim
                        downgraded to Unclear.)
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    <span className="inline-block rounded bg-amber-100 px-1 underline decoration-amber-500 decoration-wavy">
                      Amber underline
                    </span>{" "}
                    = vague wording ·{" "}
                    <span className="inline-block rounded bg-blue-200 px-1">
                      Blue highlight
                    </span>{" "}
                    = selected quote
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => handleAnalyze()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {isLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RotateCcw className="h-3.5 w-3.5" />
                  )}
                  Re-run Review
                </button>
              </div>
            )}
          </section>

          {/* RIGHT PANE: Structured Audit, Editable Brief, Client Questions */}
          <section className="lg:col-span-7 flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            {!analysis ? (
              <div className="flex flex-1 flex-col items-center justify-center py-16 text-center px-4">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                  <Search className="h-6 w-6" />
                </div>
                <h3 className="text-base font-semibold text-slate-900">
                  Paste a project request to start
                </h3>
                <p className="mt-1 max-w-md text-sm text-slate-500">
                  BriefReady will separate what is <strong>Confirmed</strong> from what is{" "}
                  <strong>Unclear</strong> or <strong>Missing</strong>, quote the client&apos;s
                  exact words, and generate an editable brief and client questions.
                </p>
              </div>
            ) : (
              <>
                {/* Tab Bar */}
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => setActiveTab("audit")}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        activeTab === "audit"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <Search className="h-3.5 w-3.5" />
                      Requirement Audit
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("brief")}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        activeTab === "brief"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <ClipboardCheck className="h-3.5 w-3.5" />
                      Editable Brief &amp; Checklist
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("questions")}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        activeTab === "questions"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                      Client Questions ({questions.length})
                    </button>
                  </div>
                </div>

                {/* TAB 1: REQUIREMENT AUDIT */}
                {activeTab === "audit" && (
                  <div className="space-y-4">
                    {analysis.summary && (
                      <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                        {analysis.summary}
                      </div>
                    )}
                    {/* Summary & Filter Pills */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            ["All", analysis.items.length],
                            ["Confirmed", confirmedCount],
                            ["Unclear", unclearCount],
                            ["Missing", missingCount],
                          ] as [StatusFilter, number][]
                        ).map(([label, count]) => (
                          <button
                            key={label}
                            type="button"
                            onClick={() => setStatusFilter(label)}
                            className={`rounded-full px-2.5 py-1 text-xs font-medium border transition cursor-pointer ${
                              statusFilter === label
                                ? "border-slate-900 bg-slate-900 text-white"
                                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            {label} ({count})
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Extracted Items */}
                    <div className="space-y-2.5">
                      {filteredItems.map((item) => {
                        const isSelected = activeItemId === item.id;
                        const statusStyles =
                          item.status === "Confirmed"
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : item.status === "Unclear"
                              ? "bg-amber-50 text-amber-800 border-amber-200"
                              : "bg-rose-50 text-rose-800 border-rose-200";

                        return (
                          <div
                            key={item.id}
                            onClick={() => {
                              setActiveItemId(item.id);
                              setActiveSpan(item.span);
                            }}
                            className={`rounded-lg border p-3 transition ${
                              item.span ? "cursor-pointer" : ""
                            } ${
                              isSelected
                                ? "border-blue-400 bg-blue-50/40 ring-1 ring-blue-300"
                                : "border-slate-200 bg-white hover:border-slate-300"
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusStyles}`}
                                >
                                  {item.status === "Confirmed" && (
                                    <CheckCircle2 className="h-3 w-3" />
                                  )}
                                  {item.status === "Unclear" && (
                                    <AlertTriangle className="h-3 w-3" />
                                  )}
                                  {item.status === "Missing" && (
                                    <XCircle className="h-3 w-3" />
                                  )}
                                  {item.status}
                                </span>
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                                  {item.category}
                                </span>
                              </div>
                              {item.span && (
                                <span className="text-[11px] font-medium text-blue-600">
                                  Click to highlight quote
                                </span>
                              )}
                            </div>

                            <h4 className="mt-1.5 text-sm font-semibold text-slate-900">
                              {item.title}
                            </h4>
                            <p className="mt-0.5 text-xs text-slate-600">{item.detail}</p>

                            {item.quote && (
                              <div className="mt-2 rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700">
                                <span className="font-semibold text-slate-500">Quote: </span>
                                &ldquo;{item.quote}&rdquo;
                              </div>
                            )}

                            {item.verificationNote && (
                              <p className="mt-1.5 text-[11px] font-medium text-amber-700">
                                {item.verificationNote}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Vague Terms Flagged */}
                    {analysis.vagueTerms.length > 0 && (
                      <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3">
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-amber-900">
                          Vague Terms Flagged ({analysis.vagueTerms.length})
                        </h4>
                        <div className="mt-2 space-y-1.5">
                          {analysis.vagueTerms.map((v, idx) => (
                            <button
                              key={`${v.term}-${idx}`}
                              type="button"
                              onClick={() => {
                                setActiveItemId(null);
                                setActiveSpan(v.span);
                              }}
                              className="flex w-full items-start justify-between gap-2 rounded-md border border-amber-200/80 bg-white px-2.5 py-1.5 text-left text-xs hover:bg-amber-50 cursor-pointer"
                            >
                              <div>
                                <span className="font-semibold text-amber-900">
                                  &ldquo;{v.quote}&rdquo;
                                </span>
                                <span className="text-slate-600"> — {v.whyUnclear}</span>
                              </div>
                              {v.span && (
                                <span className="shrink-0 text-[11px] text-blue-600">
                                  Highlight
                                </span>
                              )}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Unsettled Decisions */}
                    {analysis.unsettledDecisions.length > 0 && (
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                          Important Unsettled Decisions
                        </h4>
                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-700">
                          {analysis.unsettledDecisions.map((d, idx) => (
                            <li key={idx}>{d}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 2: EDITABLE BRIEF & CHECKLIST */}
                {activeTab === "brief" && (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-slate-500">
                        Only confirmed details are filled in. Edit any field before copying.
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleDownloadBrief}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download .md
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy("brief")}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                        >
                          {copiedType === "brief" ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              Copied Brief!
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              Copy Brief &amp; Checklist
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Editable Brief Fields */}
                    <div className="space-y-2.5">
                      {briefFields.map((field) => {
                        const isTbc =
                          field.value.trim().toLowerCase() === "to be confirmed" ||
                          !field.value.trim();

                        return (
                          <div
                            key={field.id}
                            className="rounded-lg border border-slate-200 bg-slate-50/50 p-3"
                          >
                            <div className="mb-1 flex items-center justify-between">
                              <label className="text-xs font-semibold text-slate-700">
                                {field.label}
                              </label>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  isTbc
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-emerald-100 text-emerald-800"
                                }`}
                              >
                                {isTbc ? "To be confirmed" : "Confirmed / Edited"}
                              </span>
                            </div>
                            <input
                              type="text"
                              value={field.value}
                              onChange={(e) => {
                                const val = e.target.value;
                                setBriefFields((prev) =>
                                  prev.map((f) =>
                                    f.id === field.id
                                      ? {
                                          ...f,
                                          value: val,
                                          isConfirmed:
                                            val.trim().toLowerCase() !== "to be confirmed" &&
                                            val.trim().length > 0,
                                        }
                                      : f
                                  )
                                );
                              }}
                              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                            />
                          </div>
                        );
                      })}
                    </div>

                    {/* Deliverables Checklist */}
                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                          Deliverables Checklist
                        </h4>
                        <button
                          type="button"
                          onClick={() =>
                            setChecklist((prev) => [
                              ...prev,
                              {
                                id: `chk-${Date.now()}`,
                                text: "New deliverable item",
                                status: "To be confirmed",
                                checked: false,
                                quote: null,
                              },
                            ])
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add Item
                        </button>
                      </div>

                      <div className="space-y-2">
                        {checklist.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2"
                          >
                            <input
                              type="checkbox"
                              checked={item.checked}
                              onChange={(e) =>
                                setChecklist((prev) =>
                                  prev.map((c) =>
                                    c.id === item.id ? { ...c, checked: e.target.checked } : c
                                  )
                                )
                              }
                              className="h-4 w-4 rounded border-slate-300 text-slate-900 cursor-pointer"
                            />
                            <input
                              type="text"
                              value={item.text}
                              onChange={(e) =>
                                setChecklist((prev) =>
                                  prev.map((c) =>
                                    c.id === item.id ? { ...c, text: e.target.value } : c
                                  )
                                )
                              }
                              className={`flex-1 bg-transparent text-sm focus:outline-none ${
                                item.checked ? "line-through text-slate-400" : "text-slate-800"
                              }`}
                            />
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                item.status === "Confirmed"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {item.status}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setChecklist((prev) => prev.filter((c) => c.id !== item.id))
                              }
                              className="text-slate-400 hover:text-red-600 cursor-pointer"
                              title="Remove item"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 3: CLIENT QUESTIONS */}
                {activeTab === "questions" && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-slate-500">
                        Prioritized questions you can edit and send directly to the client.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleCopy("questions")}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                      >
                        {copiedType === "questions" ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            Copied Message!
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copy Client Message
                          </>
                        )}
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {questions.map((q, idx) => {
                        const prioColor =
                          q.priority === "High"
                            ? "bg-rose-100 text-rose-800"
                            : q.priority === "Medium"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-100 text-slate-700";

                        return (
                          <div
                            key={q.id}
                            className="rounded-lg border border-slate-200 bg-white p-3"
                          >
                            <div className="mb-1.5 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-slate-400">
                                  #{idx + 1}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${prioColor}`}
                                >
                                  {q.priority} Priority
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setQuestions((prev) => prev.filter((item) => item.id !== q.id))
                                }
                                className="text-slate-400 hover:text-red-600 cursor-pointer"
                                title="Remove question"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <input
                              type="text"
                              value={q.question}
                              onChange={(e) =>
                                setQuestions((prev) =>
                                  prev.map((item) =>
                                    item.id === q.id ? { ...item, question: e.target.value } : item
                                  )
                                )
                              }
                              className="w-full rounded-md border border-slate-200 bg-slate-50/50 px-2.5 py-1.5 text-sm font-medium text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
                            />
                            <p className="mt-1 text-xs text-slate-500">
                              <strong>Why it matters:</strong> {q.reason}
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setQuestions((prev) => [
                          ...prev,
                          {
                            id: `q-${Date.now()}`,
                            priority: "Medium",
                            question: "New follow-up question for the client?",
                            reason: "Added manually.",
                          },
                        ])
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Question
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
