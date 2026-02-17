"use client";

import type { ExtractionResult, GraphNode, NodeType } from "@/lib/types";
import { NODE_TYPE_CONFIG } from "@/lib/types";
import ArtefactCard from "./ArtefactCard";

interface ArtefactPanelProps {
  result: ExtractionResult | null;
  selectedNodeId: string | null;
  onSelectNode: (id: string | null) => void;
}

const EDGE_TYPE_LABELS: Record<string, string> = {
  PART_OF: "Part of",
  MADE_BY: "Made by",
  RAISED_BY: "Raised by",
  ASSIGNED_TO: "Assigned to",
  AFFECTS: "Affects",
  CAUSES: "Causes",
  MITIGATES: "Mitigates",
  DEPENDS_ON: "Depends on",
  RELATED_TO: "Related to",
};

function groupNodesByType(nodes: GraphNode[]): Map<NodeType, GraphNode[]> {
  const groups = new Map<NodeType, GraphNode[]>();
  for (const node of nodes) {
    const existing = groups.get(node.type) || [];
    existing.push(node);
    groups.set(node.type, existing);
  }
  return groups;
}

export default function ArtefactPanel({ result, selectedNodeId, onSelectNode }: ArtefactPanelProps) {
  if (!result) {
    return (
      <div className="flex flex-col h-full bg-white">
        <div className="px-4 py-2.5 border-b border-zinc-200">
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
            Artefacts
          </h2>
        </div>
        <div className="flex-1 flex items-center justify-center text-zinc-400 text-sm px-8 text-center">
          Extract a transcript to see intelligence artefacts here.
        </div>
      </div>
    );
  }

  const groups = groupNodesByType(result.nodes);
  const nodeMap = new Map(result.nodes.map((n) => [n.id, n]));

  return (
    <div className="flex flex-col h-full bg-white">
      <div className="px-4 py-2.5 border-b border-zinc-200 flex items-center justify-between">
        <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
          Artefacts
        </h2>
        <div className="flex items-center gap-2">
          <span className="text-xs text-zinc-400">
            {result.nodes.length} nodes &middot; {result.edges.length} edges
          </span>
          {selectedNodeId && (
            <button
              onClick={() => onSelectNode(null)}
              className="text-xs text-zinc-500 hover:text-zinc-700 underline"
            >
              Clear
            </button>
          )}
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {Array.from(groups.entries()).map(([type, nodes]) => {
          const config = NODE_TYPE_CONFIG[type];
          return (
            <div key={type}>
              <div className="flex items-center gap-2 mb-2">
                <h3 className={`text-xs font-semibold ${config.color}`}>
                  {config.label}
                </h3>
                <span className="text-[10px] text-zinc-400 bg-zinc-100 px-1.5 py-0.5 rounded-full">
                  {nodes.length}
                </span>
              </div>
              <div className="space-y-1.5">
                {nodes.map((node) => (
                  <ArtefactCard
                    key={node.id}
                    node={node}
                    isSelected={selectedNodeId === node.id}
                    onSelect={onSelectNode}
                  />
                ))}
              </div>
            </div>
          );
        })}

        {result.edges.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold text-zinc-500 mb-2">Relationships</h3>
            <div className="space-y-1">
              {result.edges.map((edge, i) => {
                const sourceNode = nodeMap.get(edge.source);
                const targetNode = nodeMap.get(edge.target);
                return (
                  <div
                    key={i}
                    className="flex items-center gap-1.5 text-xs text-zinc-600 py-1 px-2 rounded bg-zinc-50"
                  >
                    <span className="font-medium truncate max-w-30">
                      {sourceNode?.label || edge.source}
                    </span>
                    <span className="text-zinc-400 shrink-0">
                      {EDGE_TYPE_LABELS[edge.type] || edge.type}
                    </span>
                    <span className="font-medium truncate max-w-30">
                      {targetNode?.label || edge.target}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
