"use client";

import React, { useEffect, useRef } from "react";
import type { TextSpan, VagueTermFlag } from "@/lib/types";

interface HighlightedRequestProps {
  rawInput: string;
  activeSpan: TextSpan | null;
  vagueTerms: VagueTermFlag[];
}

export function HighlightedRequest({
  rawInput,
  activeSpan,
  vagueTerms,
}: HighlightedRequestProps) {
  const activeMarkRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (activeSpan && activeMarkRef.current) {
      activeMarkRef.current.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [activeSpan]);
  // Build non-overlapping segments for rendering
  type Segment = {
    text: string;
    isActive: boolean;
    vagueTerm?: VagueTermFlag;
  };

  const points = new Set<number>([0, rawInput.length]);
  if (activeSpan && activeSpan.start >= 0 && activeSpan.end <= rawInput.length) {
    points.add(activeSpan.start);
    points.add(activeSpan.end);
  }
  for (const v of vagueTerms) {
    if (v.span && v.span.start >= 0 && v.span.end <= rawInput.length) {
      points.add(v.span.start);
      points.add(v.span.end);
    }
  }

  const sorted = Array.from(points).sort((a, b) => a - b);
  const segments: Segment[] = [];

  for (let i = 0; i < sorted.length - 1; i++) {
    const start = sorted[i];
    const end = sorted[i + 1];
    if (end <= start) continue;

    const isActive = Boolean(
      activeSpan && start >= activeSpan.start && end <= activeSpan.end
    );
    const vagueTerm = vagueTerms.find(
      (v) => v.span && start >= v.span.start && end <= v.span.end
    );

    segments.push({
      text: rawInput.slice(start, end),
      isActive,
      vagueTerm,
    });
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-sm leading-relaxed text-slate-800 whitespace-pre-wrap font-normal">
      {segments.map((seg, idx) => {
        if (seg.isActive) {
          return (
            <mark
              key={idx}
              ref={activeMarkRef}
              className="rounded bg-blue-200/90 px-0.5 py-0.5 font-medium text-slate-950 ring-1 ring-blue-400"
            >
              {seg.text}
            </mark>
          );
        }
        if (seg.vagueTerm) {
          return (
            <span
              key={idx}
              title={`Vague term: ${seg.vagueTerm.whyUnclear}`}
              className="rounded bg-amber-100/90 px-0.5 underline decoration-amber-500 decoration-wavy underline-offset-2"
            >
              {seg.text}
            </span>
          );
        }
        return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
      })}
    </div>
  );
}
