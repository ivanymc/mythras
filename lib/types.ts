import type { ExtractionResult, NodeType } from "./schemas";

export type { ExtractionResult, GraphNode, GraphEdge, Evidence, NodeType, EdgeType } from "./schemas";

export interface HighlightSpan {
  start: number;
  end: number;
  color: string;
}

export interface NodeTypeConfig {
  color: string;
  bg: string;
  border: string;
  highlight: string;
  graphColor: string;
  label: string;
}

export const NODE_TYPE_CONFIG: Record<NodeType, NodeTypeConfig> = {
  Project:    { color: "text-blue-700",    bg: "bg-blue-50",     border: "border-l-blue-500",    highlight: "bg-blue-200/60",    graphColor: "#3b82f6", label: "Projects" },
  Person:     { color: "text-emerald-700", bg: "bg-emerald-50",  border: "border-l-emerald-500", highlight: "bg-emerald-200/60", graphColor: "#10b981", label: "People" },
  OrgGroup:   { color: "text-violet-700",  bg: "bg-violet-50",   border: "border-l-violet-500",  highlight: "bg-violet-200/60",  graphColor: "#8b5cf6", label: "Groups" },
  Milestone:  { color: "text-amber-700",   bg: "bg-amber-50",    border: "border-l-amber-500",   highlight: "bg-amber-200/60",   graphColor: "#f59e0b", label: "Milestones" },
  Decision:   { color: "text-rose-700",    bg: "bg-rose-50",     border: "border-l-rose-500",    highlight: "bg-rose-200/60",    graphColor: "#f43f5e", label: "Decisions" },
  Risk:       { color: "text-red-700",     bg: "bg-red-50",      border: "border-l-red-500",     highlight: "bg-red-200/60",     graphColor: "#ef4444", label: "Risks" },
  Action:     { color: "text-cyan-700",    bg: "bg-cyan-50",     border: "border-l-cyan-500",    highlight: "bg-cyan-200/60",    graphColor: "#06b6d4", label: "Actions" },
  Regulation: { color: "text-slate-700",   bg: "bg-slate-100",   border: "border-l-slate-500",   highlight: "bg-slate-200/60",   graphColor: "#64748b", label: "Regulations" },
  Region:     { color: "text-orange-700",  bg: "bg-orange-50",   border: "border-l-orange-500",  highlight: "bg-orange-200/60",  graphColor: "#f97316", label: "Regions" },
  Insight:    { color: "text-pink-700",    bg: "bg-pink-50",     border: "border-l-pink-500",    highlight: "bg-pink-200/60",    graphColor: "#ec4899", label: "Insights" },
};

export interface AppState {
  transcript: string;
  result: ExtractionResult | null;
  selectedNodeId: string | null;
  loading: boolean;
  error: string | null;
}
