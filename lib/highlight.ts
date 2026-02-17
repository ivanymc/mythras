import type { ExtractionResult, GraphNode, HighlightSpan } from "./types";
import { NODE_TYPE_CONFIG } from "./types";

/** Normalize a single character: smart quotes/dashes → ASCII */
function normalizeChar(ch: string): string {
  if ("\u2018\u2019\u2032\u0060".includes(ch)) return "'";
  if ("\u201C\u201D\u2033".includes(ch)) return '"';
  if ("\u2013\u2014".includes(ch)) return "-";
  return ch.toLowerCase();
}

/**
 * Build a whitespace-collapsed, normalized version of a string
 * with a position map back to the original.
 *
 * - Collapses all whitespace runs to a single space
 * - Rejoins hyphenated line breaks (e.g. "three-\nweek" → "three-week")
 * - Normalizes smart quotes/dashes to ASCII
 */
function buildSearchable(text: string): { normalized: string; map: number[] } {
  let normalized = "";
  const map: number[] = [];
  let i = 0;

  while (i < text.length) {
    if (/\s/.test(text[i])) {
      if (normalized.length > 0 && normalized[normalized.length - 1] === "-") {
        // Hyphen before whitespace → rejoin (line-wrap)
        i++;
      } else if (normalized.length > 0 && normalized[normalized.length - 1] !== " ") {
        normalized += " ";
        map.push(i);
        i++;
      } else {
        i++;
      }
    } else {
      normalized += normalizeChar(text[i]);
      map.push(i);
      i++;
    }
  }

  return { normalized, map };
}

/** Normalize a quote string for substring matching */
function normalizeQuote(text: string): string {
  return text
    .replace(/[\u2018\u2019\u2032\u0060]/g, "'")
    .replace(/[\u201C\u201D\u2033]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\s+/g, " ")
    .toLowerCase()
    .trim();
}

/**
 * Compute highlight spans for a selected node's evidence quotes.
 * Handles smart quotes, collapsed whitespace, and hyphenated line breaks.
 */
export function computeHighlightSpans(
  transcript: string,
  nodeId: string | null,
  result: ExtractionResult | null
): HighlightSpan[] {
  if (!nodeId || !result) return [];

  const node = result.nodes.find((n: GraphNode) => n.id === nodeId);
  if (!node) return [];

  const spans: HighlightSpan[] = [];
  const { normalized, map } = buildSearchable(transcript);
  const color = NODE_TYPE_CONFIG[node.type].highlight;

  for (const ev of node.evidence) {
    const nq = normalizeQuote(ev.quote);
    let searchFrom = 0;

    while (true) {
      const idx = normalized.indexOf(nq, searchFrom);
      if (idx === -1) break;

      const start = map[idx];
      const lastIdx = idx + nq.length - 1;
      const end = lastIdx + 1 < map.length ? map[lastIdx + 1] : transcript.length;

      spans.push({ start, end, color });
      searchFrom = idx + 1;
    }
  }

  return spans.sort((a, b) => a.start - b.start);
}
