"use client";

import { useState } from "react";
import type { ExtractionResult } from "@/lib/types";

interface JsonDrawerProps {
  open: boolean;
  onClose: () => void;
  result: ExtractionResult | null;
}

export default function JsonDrawer({ open, onClose, result }: JsonDrawerProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const json = result ? JSON.stringify(result, null, 2) : null;

  const handleCopy = () => {
    if (!json) return;
    navigator.clipboard.writeText(json);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative ml-auto w-[600px] max-w-[80vw] h-full bg-white shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200">
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
            Extraction JSON
          </h2>
          <div className="flex items-center gap-3">
            {json && (
              <button onClick={handleCopy} className="text-xs text-zinc-500 hover:text-zinc-700">
                {copied ? "Copied!" : "Copy"}
              </button>
            )}
            <button
              onClick={onClose}
              className="text-zinc-400 hover:text-zinc-700 text-lg leading-none"
            >
              &times;
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-auto p-4">
          {json ? (
            <pre className="text-xs text-zinc-700 font-mono whitespace-pre-wrap leading-relaxed">
              {json}
            </pre>
          ) : (
            <p className="text-sm text-zinc-400 text-center mt-12">
              Run an extraction to see JSON output.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
