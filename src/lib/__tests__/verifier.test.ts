import assert from "node:assert/strict";
import test from "node:test";
import { runFallbackAnalysis } from "../fallback-analyzer";
import {
  detectVagueTermsDeterministically,
  findQuoteSpan,
  verifyAnalysisResult,
} from "../verifier";

test("findQuoteSpan locates exact and whitespace-normalized substrings", () => {
  const input = "Hi,\nwe need a   modern website\nwith a menu.";
  const exact = findQuoteSpan(input, "with a menu");
  assert.ok(exact);
  assert.equal(input.slice(exact.start, exact.end), "with a menu");

  const norm = findQuoteSpan(input, "we need a modern website");
  assert.ok(norm);
  assert.equal(input.slice(norm.start, norm.end), "we need a   modern website");
});

test("verifyAnalysisResult downgrades hallucinated Confirmed items", () => {
  const input = "Build a modern website quickly";
  const result = verifyAnalysisResult(input, {
    mode: "gemini",
    summary: "Test",
    items: [
      {
        id: "1",
        category: "Deliverables",
        title: "5-page React site",
        detail: "Invented detail",
        status: "Confirmed",
        quote: "5-page React site",
        span: null,
        verified: false,
      },
      {
        id: "2",
        category: "Deliverables",
        title: "Website",
        detail: "Mentioned",
        status: "Unclear",
        quote: "modern website",
        span: null,
        verified: false,
      },
    ],
    vagueTerms: [],
    unsettledDecisions: [],
    briefFields: [],
    checklist: [],
    questions: [],
  });

  assert.equal(result.items[0].status, "Unclear");
  assert.equal(result.items[0].verified, false);
  assert.equal(result.verificationStats.downgradedCount, 1);
  assert.equal(result.items[1].verified, true);
  assert.equal(result.items[1].quote, "modern website");
});

test("detectVagueTermsDeterministically flags subjective words with spans", () => {
  const input = "Need a modern, simple site ASAP";
  const flags = detectVagueTermsDeterministically(input);
  const terms = flags.map((f) => f.term.toLowerCase());
  assert.deepEqual(terms, ["modern", "simple", "asap"]);
  for (const flag of flags) {
    assert.ok(flag.span);
    assert.equal(input.slice(flag.span.start, flag.span.end), flag.term);
  }
});

test("runFallbackAnalysis handles ultra-short prompt without inventing features", () => {
  const res = runFallbackAnalysis("Build a modern website quickly");
  assert.equal(res.mode, "fallback");
  assert.ok(res.vagueTerms.length >= 2);
  assert.ok(res.questions.length >= 2);
  assert.ok(res.briefFields.some((f) => f.value === "To be confirmed"));
});

test("runFallbackAnalysis extracts page count, SaaS features, and month-first dates", () => {
  const res = runFallbackAnalysis(
    "Need a 5-page landing page with pricing table, testimonials, and Stripe checkout by Jan 15."
  );
  const pagesField = res.briefFields.find((f) => f.id === "bf-pages");
  assert.equal(pagesField?.value, "5-page");
  assert.equal(pagesField?.isConfirmed, true);

  const dateItem = res.items.find((i) => i.category === "Dates");
  assert.equal(dateItem?.status, "Confirmed");
  assert.equal(dateItem?.quote, "Jan 15");

  assert.ok(res.items.some((i) => i.title.includes("pricing table")));
  assert.ok(res.items.some((i) => i.title.includes("testimonials")));
  assert.ok(res.items.some((i) => i.title.includes("online payments")));
});

test("verifyAnalysisResult downgrades unverified Confirmed checklist items", () => {
  const res = verifyAnalysisResult("Build a bakery website", {
    mode: "gemini",
    summary: "Test",
    items: [],
    vagueTerms: [],
    unsettledDecisions: [],
    briefFields: [],
    checklist: [
      {
        id: "c1",
        text: "Setup Stripe payments",
        status: "Confirmed",
        checked: false,
        quote: "Stripe payments",
      },
    ],
    questions: [],
  });
  assert.equal(res.checklist[0].status, "To be confirmed");
  assert.equal(res.checklist[0].quote, null);
});
