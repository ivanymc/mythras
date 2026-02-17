"use client";

import { useMutation } from "@tanstack/react-query";
import type { ExtractionResult } from "./schemas";
import { saveExtraction } from "./extraction-store";

async function extractArtefacts(transcript: string): Promise<ExtractionResult> {
  const res = await fetch("/api/extract", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ transcript }),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || "Extraction failed.");
  }

  return data;
}

export function useExtraction(onSuccess: (data: ExtractionResult, transcript: string) => void) {
  return useMutation({
    mutationFn: extractArtefacts,
    onSuccess: (data, transcript) => {
      saveExtraction(transcript, data);
      onSuccess(data, transcript);
    },
  });
}
