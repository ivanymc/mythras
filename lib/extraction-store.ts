import type { ExtractionResult } from "./schemas";

const STORAGE_KEY = "mythras_latest_extraction";

export function saveExtraction(transcript: string, result: ExtractionResult): void {
  const record = {
    timestamp: new Date().toISOString(),
    transcriptPreview: transcript.slice(0, 120),
    result,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
}
