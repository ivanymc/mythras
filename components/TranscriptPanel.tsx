"use client";

import { useEffect, useRef, useCallback } from "react";
import type { HighlightSpan } from "@/lib/types";

interface TranscriptPanelProps {
  transcript: string;
  onTranscriptChange: (text: string) => void;
  highlightSpans: HighlightSpan[];
  isEditable: boolean;
}

function renderWithHighlights(
  text: string,
  spans: HighlightSpan[],
  firstHighlightRef: React.RefObject<HTMLElement | null>
) {
  if (spans.length === 0) return [text];

  const parts: React.ReactNode[] = [];
  let cursor = 0;
  let isFirst = true;

  for (const span of spans) {
    if (span.start > cursor) {
      parts.push(
        <span key={`t-${cursor}`}>{text.slice(cursor, span.start)}</span>
      );
    }
    const ref = isFirst ? firstHighlightRef : undefined;
    isFirst = false;
    parts.push(
      <mark
        key={`h-${span.start}`}
        ref={ref as React.Ref<HTMLElement>}
        className={`${span.color} rounded px-0.5 scroll-mt-24 transition-colors duration-200`}
      >
        {text.slice(span.start, span.end)}
      </mark>
    );
    cursor = span.end;
  }

  if (cursor < text.length) {
    parts.push(
      <span key={`t-${cursor}`}>{text.slice(cursor)}</span>
    );
  }

  return parts;
}

export default function TranscriptPanel({
  transcript,
  onTranscriptChange,
  highlightSpans,
  isEditable,
}: TranscriptPanelProps) {
  const firstHighlightRef = useRef<HTMLElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (firstHighlightRef.current) {
      firstHighlightRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [highlightSpans]);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      onTranscriptChange(e.target.value);
    },
    [onTranscriptChange]
  );

  return (
    <div className="flex flex-col h-full overflow-y-auto border-r border-zinc-200 bg-zinc-50">
      <div className="px-4 py-2.5 border-b border-zinc-200 bg-white">
        <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
          Transcript
        </h2>
      </div>
      <div ref={scrollContainerRef} className="flex-1 p-4">
        {isEditable ? (
          <textarea
            value={transcript}
            onChange={handleChange}
            placeholder="Paste your interview transcript here, or click 'Load Sample' to try with example data..."
            className="w-full h-full resize-none bg-transparent text-sm text-zinc-700 font-mono leading-relaxed placeholder:text-zinc-400 focus:outline-none"
          />
        ) : (
          <div className="text-sm text-zinc-700 font-mono leading-relaxed whitespace-pre-wrap">
            {renderWithHighlights(transcript, highlightSpans, firstHighlightRef)}
          </div>
        )}
      </div>
    </div>
  );
}
