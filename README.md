# Mythras — Intelligence Extraction Prototype

A Next.js prototype that turns noisy interview transcripts into structured, traceable intelligence for enterprise partners.

This repo is built around the challenge of extracting the signal from a project update transcript:

- **Extract the logic**: identify the key artefacts (risks, decisions, actions, people, milestones, etc.).
- **Prove the truth**: keep each artefact tied to exact source quotes.
- **Surface the value**: present outcomes in a clear, non-technical UI.

---

## Challenge Fit (How This Prototype Answers the Exercise)

Given a transcript, the app:

1. **Parses and structures intelligence** into a graph-shaped JSON model (`nodes` + `edges`) via an LLM-backed extraction endpoint.
2. **Enforces traceability** by requiring evidence quotes and validating output schema server-side before returning results.
3. **Presents results in an enterprise-friendly workspace** with three synchronized panels:
   - transcript with source highlights,
   - grouped artefact cards + relationship list,
   - interactive relationship graph.

This makes it easy for a partner to move from "what happened" to "what matters" with verifiable source context.

---

## End-to-End Core Flow (Whole Repo)

## 0) App shell + providers boot

- `app/layout.tsx` wraps the app in `Providers`, which initializes React Query for request/mutation state.
- Global styling and typography are loaded from `app/globals.css`.

## 1) User lands on the workspace

- Main UI lives in `app/page.tsx`.
- The page manages core client state:
  - `transcript`
  - `result` (validated extraction JSON)
  - `selectedNodeId`
  - JSON drawer visibility
  - panel widths for resizable layout

### Auto-start behavior

On first load, the app:

- injects `SAMPLE_TRANSCRIPT` from `lib/sample-transcript.ts`, and
- immediately triggers extraction using the same pipeline as manual usage.

This gives reviewers an instant demo without setup.

## 2) Extraction trigger (manual or auto)

From `Header` actions:

- **Load Sample** resets state and loads example transcript.
- **Extract Artefacts** posts transcript to `/api/extract`.

Client mutation wiring:

- `lib/use-extraction.ts` defines a React Query mutation calling the API route.
- On success, extraction is persisted to localStorage via `lib/extraction-store.ts` and bubbled back to page state.

## 3) Server-side extraction + validation

Route: `app/api/extract/route.ts`

Flow inside POST:

1. Parse request JSON and enforce minimum transcript length (50 chars).
2. Call OpenAI chat completions with:
   - system prompt from `lib/prompt.ts`,
   - user prompt constructed by `buildUserPrompt(transcript)`,
   - `response_format: json_object` for machine-readable output.
3. Parse raw model JSON.
4. Sanitize unknown enum values (`node.type`, `edge.type`) into safe defaults.
5. Validate with Zod schema (`ExtractionResultSchema`) from `lib/schemas.ts`.
6. Return validated JSON or structured error response.

Why this matters:

- Ensures extracted artefacts have consistent structure.
- Prevents malformed outputs from breaking UI.
- Guarantees evidence arrays exist on nodes/edges for traceability.

## 4) Intelligence schema (contract)

`lib/schemas.ts` defines the canonical data model:

- **Node types**: `Project`, `Person`, `OrgGroup`, `Milestone`, `Decision`, `Risk`, `Action`, `Regulation`, `Region`, `Insight`
- **Edge types**: `PART_OF`, `MADE_BY`, `RAISED_BY`, `ASSIGNED_TO`, `AFFECTS`, `CAUSES`, `MITIGATES`, `DEPENDS_ON`, `RELATED_TO`
- **Evidence**: `quote` (+ optional `speaker`) required on every node/edge.

`lib/prompt.ts` explicitly instructs the model to:

- copy **exact** transcript substrings for quotes,
- extract hidden risks and implied decisions,
- return only valid JSON in the expected schema.

## 5) Synchronized presentation layer (value + traceability)

### A) Transcript panel (source of truth)

`components/TranscriptPanel.tsx`

- Editable textarea before extraction.
- Read-only rendered transcript after extraction.
- Applies evidence highlights for selected artefact.
- Auto-scrolls to first highlight when selection changes.

Highlighting engine:

- `lib/highlight.ts` computes highlight spans from selected node evidence.
- It normalizes smart quotes/dashes, collapses whitespace, and handles hyphenated line breaks to improve quote matching reliability.

### B) Artefact panel (decision-ready summary)

`components/ArtefactPanel.tsx` + `components/ArtefactCard.tsx`

- Groups nodes by type using label/color config from `lib/types.ts`.
- Shows concise summary cards with evidence count.
- Lists human-readable relationships beneath cards.
- Selecting a card sets `selectedNodeId`, driving cross-panel focus.

### C) Graph panel (systems view)

`components/GraphPanel.tsx` using ECharts force graph:

- Renders nodes and validated links.
- Colors/categories by node type.
- Supports pan/zoom/drag for exploration.
- Clicking a node selects it, syncing with transcript highlights + artefact selection.
- Focus/adjacency emphasis is dispatched when a node is selected.

### D) JSON drawer (audit/debug mode)

`components/JsonDrawer.tsx`

- Shows raw extraction JSON.
- Copy-to-clipboard support.
- Useful for trust, QA, and handoff to downstream systems.

## 6) Workspace ergonomics

- `components/ResizeHandle.tsx` enables drag-resizing between transcript, artefact list, and graph.
- `components/LoadingOverlay.tsx` gives clear in-context progress feedback while extraction/graph generation are running.
- `components/Header.tsx` centralizes primary actions and state-aware button availability.

---

## Architectural Summary

- **Frontend**: Next.js App Router + React 19 + Tailwind CSS + ECharts.
- **Data fetching/state for async extraction**: TanStack React Query.
- **Backend (BFF pattern)**: Next.js route handler as LLM orchestration + guardrail layer.
- **Validation**: Zod schema as strict contract between model output and UI.
- **Persistence**: localStorage snapshot of latest extraction.

This architecture keeps the prototype fast to build while still enforcing strong output quality.

---

## How This Maps to Enterprise Partner Needs

- **Actionable clarity**: artefacts grouped into familiar categories (risk, decision, action, etc.).
- **Traceability/auditability**: each point linked to exact transcript evidence.
- **Relationship intelligence**: graph reveals dependencies and impact paths beyond linear notes.
- **Operational readiness**: JSON export view supports integration paths.

---

## Local Run

## Prerequisites

- Node.js 20+
- An OpenAI API key available to the server runtime (e.g. `OPENAI_API_KEY`)

## Commands

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

Optional checks:

```bash
npm run lint
npm run build
```

---

## Repository Map

- `app/page.tsx` — main workspace orchestration.
- `app/api/extract/route.ts` — extraction API route, sanitization, schema validation.
- `lib/prompt.ts` — extraction instructions to model.
- `lib/schemas.ts` — canonical extraction contract.
- `lib/highlight.ts` — transcript evidence matching + highlighting spans.
- `lib/use-extraction.ts` — client mutation hook.
- `components/*` — UI panels and interaction primitives.

---

## Notes for Demo Reviewers

- The app auto-loads a realistic sample transcript and auto-runs extraction on first visit.
- To test with your own transcript, paste content into the transcript panel and click **Extract Artefacts**.
- Select any artefact card or graph node to see linked source highlights in the transcript.
