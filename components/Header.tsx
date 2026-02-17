"use client";

interface HeaderProps {
  onLoadSample: () => void;
  onExtract: () => void;
  onToggleJson: () => void;
  loading: boolean;
  hasTranscript: boolean;
  hasResult: boolean;
}

export default function Header({ onLoadSample, onExtract, onToggleJson, loading, hasTranscript, hasResult }: HeaderProps) {
  return (
    <header className="flex items-center justify-between h-14 px-6 bg-white border-b border-zinc-200 shrink-0">
      <div className="flex items-center gap-3">
        <h1 className="text-lg font-semibold text-zinc-900 tracking-tight">Mythras</h1>
        <span className="text-xs text-zinc-400 font-medium uppercase tracking-wider">Intelligence Extraction</span>
      </div>
      <div className="flex items-center gap-2">
        {hasResult && (
          <button
            onClick={onToggleJson}
            className="px-3 py-1.5 text-sm text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 rounded-md transition-colors font-mono"
          >
            {"{ }"} JSON
          </button>
        )}
        <button
          onClick={onLoadSample}
          disabled={loading}
          className="px-3 py-1.5 text-sm text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 rounded-md transition-colors disabled:opacity-50"
        >
          Load Sample
        </button>
        <button
          onClick={onExtract}
          disabled={loading || !hasTranscript}
          className="px-4 py-1.5 text-sm font-medium text-white bg-zinc-900 hover:bg-zinc-800 rounded-md transition-colors disabled:opacity-50 flex items-center gap-2"
        >
          {loading ? (
            <>
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Extracting...
            </>
          ) : (
            "Extract Artefacts"
          )}
        </button>
      </div>
    </header>
  );
}
