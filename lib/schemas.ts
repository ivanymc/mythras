import { z } from "zod";

export const EvidenceSchema = z.object({
  quote: z.string().min(1),
  speaker: z.string().optional(),
});

export const NodeTypeEnum = z.enum([
  "Project",
  "Person",
  "OrgGroup",
  "Milestone",
  "Decision",
  "Risk",
  "Action",
  "Regulation",
  "Region",
  "Insight",
]);

export const NodeSchema = z.object({
  id: z.string(),
  type: NodeTypeEnum,
  label: z.string(),
  summary: z.string(),
  evidence: z.array(EvidenceSchema).min(1),
});

export const EdgeTypeEnum = z.enum([
  "PART_OF",
  "MADE_BY",
  "RAISED_BY",
  "ASSIGNED_TO",
  "AFFECTS",
  "CAUSES",
  "MITIGATES",
  "DEPENDS_ON",
  "RELATED_TO",
]);

export const EdgeSchema = z.object({
  source: z.string(),
  target: z.string(),
  type: EdgeTypeEnum,
  label: z.string().optional(),
  evidence: z.array(EvidenceSchema).min(1),
});

export const ExtractionResultSchema = z.object({
  nodes: z.array(NodeSchema).min(1),
  edges: z.array(EdgeSchema),
});

export type ExtractionResult = z.infer<typeof ExtractionResultSchema>;
export type GraphNode = z.infer<typeof NodeSchema>;
export type GraphEdge = z.infer<typeof EdgeSchema>;
export type Evidence = z.infer<typeof EvidenceSchema>;
export type NodeType = z.infer<typeof NodeTypeEnum>;
export type EdgeType = z.infer<typeof EdgeTypeEnum>;
