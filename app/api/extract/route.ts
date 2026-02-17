import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { ExtractionResultSchema, NodeTypeEnum, EdgeTypeEnum } from "@/lib/schemas";
import { SYSTEM_PROMPT, buildUserPrompt } from "@/lib/prompt";

const openai = new OpenAI();

const VALID_NODE_TYPES = new Set<string>(NodeTypeEnum.options);
const VALID_EDGE_TYPES = new Set<string>(EdgeTypeEnum.options);

/** Coerce unknown enum values to safe fallbacks before Zod validation */
function sanitizeLlmResponse(data: Record<string, unknown>): void {
  const nodes = data.nodes as Array<Record<string, unknown>> | undefined;
  const edges = data.edges as Array<Record<string, unknown>> | undefined;

  if (nodes) {
    for (const node of nodes) {
      if (!VALID_NODE_TYPES.has(node.type as string)) node.type = "Insight";
    }
  }
  if (edges) {
    for (const edge of edges) {
      if (!VALID_EDGE_TYPES.has(edge.type as string)) edge.type = "RELATED_TO";
    }
  }
}

export async function POST(req: NextRequest) {
  try {
    const { transcript } = await req.json();

    if (!transcript || typeof transcript !== "string" || transcript.trim().length < 50) {
      return NextResponse.json(
        { error: "Transcript must be at least 50 characters." },
        { status: 400 }
      );
    }

    const completion = await openai.chat.completions.create({
      model: "gpt-4.1-mini",
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: buildUserPrompt(transcript) },
      ],
    });

    const raw = completion.choices[0].message.content;
    if (!raw) {
      return NextResponse.json(
        { error: "Empty response from model." },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(raw);
    sanitizeLlmResponse(parsed);
    const validated = ExtractionResultSchema.safeParse(parsed);

    if (!validated.success) {
      console.error("Schema validation failed:", validated.error.flatten());
      return NextResponse.json(
        { error: "Extraction produced invalid structure.", details: validated.error.flatten() },
        { status: 422 }
      );
    }

    return NextResponse.json(validated.data);
  } catch (err) {
    console.error("Extraction error:", err);
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
