"use client";

import type { GraphNode } from "@/lib/types";
import { NODE_TYPE_CONFIG } from "@/lib/types";

interface ArtefactCardProps {
  node: GraphNode;
  isSelected: boolean;
  onSelect: (id: string) => void;
}

export default function ArtefactCard({ node, isSelected, onSelect }: ArtefactCardProps) {
  const config = NODE_TYPE_CONFIG[node.type];

  return (
    <button
      onClick={() => onSelect(node.id)}
      className={`w-full text-left p-3 rounded-lg border border-l-4 transition-all duration-150 ${config.border} ${
        isSelected
          ? `${config.bg} ring-2 ring-zinc-300 shadow-sm`
          : "bg-white hover:bg-zinc-50 hover:shadow-sm"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-0.5">
            <span className={`text-[10px] font-semibold uppercase tracking-wider ${config.color}`}>
              {node.type}
            </span>
          </div>
          <h3 className="text-sm font-medium text-zinc-900 truncate">{node.label}</h3>
          <p className="text-xs text-zinc-500 mt-1 line-clamp-2">{node.summary}</p>
        </div>
        <span className="text-[10px] text-zinc-400 bg-zinc-100 px-1.5 py-0.5 rounded-full shrink-0">
          {node.evidence.length} ref{node.evidence.length !== 1 ? "s" : ""}
        </span>
      </div>
    </button>
  );
}
