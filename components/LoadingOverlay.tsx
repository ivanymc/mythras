"use client";

export default function PanelLoading({ message = "Extracting intelligence artefacts..." }: { message?: string }) {
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/80 backdrop-blur-sm">
      <div className="flex flex-col items-center gap-3">
        <svg className="animate-spin h-6 w-6 text-zinc-900" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
        <p className="text-xs font-medium text-zinc-500">{message}</p>
      </div>
    </div>
  );
}
