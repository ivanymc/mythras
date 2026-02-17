"use client";

import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import Header from "@/components/Header";
import PanelLoading from "@/components/LoadingOverlay";
import TranscriptPanel from "@/components/TranscriptPanel";
import ArtefactPanel from "@/components/ArtefactPanel";
import GraphPanel from "@/components/GraphPanel";
import ResizeHandle from "@/components/ResizeHandle";
import JsonDrawer from "@/components/JsonDrawer";
import { SAMPLE_TRANSCRIPT } from "@/lib/sample-transcript";
import { useExtraction } from "@/lib/use-extraction";
import { computeHighlightSpans } from "@/lib/highlight";
import type { ExtractionResult } from "@/lib/types";

const MIN_PANEL_WIDTH = 200;

export default function Home() {
  const [transcript, setTranscript] = useState("");
  const [result, setResult] = useState<ExtractionResult | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [jsonDrawerOpen, setJsonDrawerOpen] = useState(false);
  const [leftWidth, setLeftWidth] = useState(350);
  const [rightWidth, setRightWidth] = useState(380);

  const extraction = useExtraction((data) => setResult(data));
  const loading = extraction.isPending;
  const error = extraction.error?.message ?? null;

  // Auto-load sample and extract on first visit
  const hasAutoStarted = useRef(false);
  useEffect(() => {
    if (hasAutoStarted.current) return;
    hasAutoStarted.current = true;
    setTranscript(SAMPLE_TRANSCRIPT);
    extraction.mutate(SAMPLE_TRANSCRIPT);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const highlightSpans = useMemo(
    () => computeHighlightSpans(transcript, selectedNodeId, result),
    [transcript, selectedNodeId, result]
  );

  const handleLoadSample = useCallback(() => {
    setTranscript(SAMPLE_TRANSCRIPT);
    setResult(null);
    setSelectedNodeId(null);
    extraction.reset();
  }, [extraction]);

  const handleExtract = useCallback(() => {
    setResult(null);
    setSelectedNodeId(null);
    extraction.mutate(transcript);
  }, [transcript, extraction]);

  const handleSelectNode = useCallback((id: string | null) => {
    setSelectedNodeId((prev) => (prev === id ? null : id));
  }, []);

  const handleResizeLeft = useCallback((delta: number) => {
    setLeftWidth((w) => Math.max(MIN_PANEL_WIDTH, w + delta));
  }, []);

  const handleResizeRight = useCallback((delta: number) => {
    setRightWidth((w) => Math.max(MIN_PANEL_WIDTH, w - delta));
  }, []);

  return (
    <div className="flex flex-col h-screen bg-zinc-50">
      <Header
        onLoadSample={handleLoadSample}
        onExtract={handleExtract}
        onToggleJson={() => setJsonDrawerOpen((o) => !o)}
        loading={loading}
        hasTranscript={transcript.trim().length >= 50}
        hasResult={!!result}
      />

      {error && (
        <div className="px-6 py-2 bg-red-50 border-b border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      <main className="flex-1 flex overflow-hidden">
        <div style={{ width: leftWidth }} className="shrink-0 overflow-hidden">
          <TranscriptPanel
            transcript={transcript}
            onTranscriptChange={setTranscript}
            highlightSpans={highlightSpans}
            isEditable={!result}
          />
        </div>
        <ResizeHandle onResize={handleResizeLeft} />
        <div className="flex-1 min-w-0 overflow-hidden relative">
          {loading && <PanelLoading />}
          <ArtefactPanel
            result={result}
            selectedNodeId={selectedNodeId}
            onSelectNode={handleSelectNode}
          />
        </div>
        <ResizeHandle onResize={handleResizeRight} />
        <div style={{ width: rightWidth }} className="shrink-0 overflow-hidden relative">
          {loading && <PanelLoading message="Building graph..." />}
          <GraphPanel
            result={result}
            selectedNodeId={selectedNodeId}
            onSelectNode={handleSelectNode}
          />
        </div>
      </main>

      <JsonDrawer
        open={jsonDrawerOpen}
        onClose={() => setJsonDrawerOpen(false)}
        result={result}
      />
    </div>
  );
}
