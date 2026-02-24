# Mythras MVP — Technical Architecture Briefing

---

## Executive Summary

Mythras is, at its core, a data acquisition problem disguised as a software product. The raw asset — a consulting firm's proprietary judgement — exists only in the heads of its people, expressed in passing conversations and informal decisions that currently leave no structured trace. The technical task is to intercept those moments, draw the reasoning out through a natural conversation, and persist it in a form that is queryable, computable, and defensible as an institutional asset over time.

The four modules divide cleanly into two halves: **capture** (Signal Detection + Voice Interview Engine) and **structure** (Ontology Reasoning + Client Dashboard). The capture half is an integration and UX problem. The structure half is an AI and schema problem. They are very different kinds of hard.

For the MVP, Modules 1 and 2 should be treated as **configuration problems, not engineering problems**. n8n handles signal detection as a managed workflow layer; VAPI handles the voice interview as a managed runtime. This frees the founding engineering effort to concentrate entirely on Modules 3 and 4, where the actual differentiation and defensibility lives.

The technical bet Mythras is making is not that AI can transcribe decisions — transcription is a commodity. The bet is that **the right schema can preserve the reasoning behind a decision**, which is the only part that competitors cannot replicate from public data or first principles. Everything in this document follows from that premise.

---

## System Architecture Overview

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                          MYTHRAS MVP ARCHITECTURE                            │
│                                                                              │
│  ┌───────────────┐    ┌─────────────────────────┐    ┌────────────────────┐  │
│  │  Client Tools │    │  Signal Detection       │    │  Interview Engine  │  │
│  │               │    │                         │    │                    │  │
│  │  Jira         │──▶│  n8n Workflow           │───▶│  VAPI.ai           │  │
│  │  Salesforce   │    │  · Native connectors    │    │  · Telephony       │  │
│  │  Slack        │    │  · LLM classification   │    │  · STT (Deepgram)  │  │
│  │  Linear etc.  │    │  · Dedup + retry        │    │  · LLM FSM         │  │
│  └───────────────┘    │  · VAPI trigger         │    │  · TTS             │  │
│                       └─────────────────────────┘    └────────┬───────────┘  │
│                                                               │  transcript  │
│  ┌───────────────────────────┐    ┌───────────────────────────▼───────────┐  │
│  │  Client Intelligence      │    │  Ontology Reasoning & Structuring     │  │
│  │  Dashboard                │    │                                       │  │
│  │                           │    │  Dual-Ontology Extraction (Python)    │  │
│  │  Graph Visualisation      │◀──│  Entity Resolution (3-pass)           │  │
│  │  Decision Timeline        │    │  Confidence Scoring                   │  │
│  │  Analyst Review Queue     │    │  OWL Validation (batch)               │  │
│  │  NL Query Interface       │    │  Neo4j Graph Storage                  │  │
│  └───────────────────────────┘    └───────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────────────┘
```

**Signal Detection (n8n)** monitors connected client tools for decision events via native integrations. Workflows normalise event streams, classify them with a lightweight LLM node, and trigger VAPI when a decision is confirmed. Output: a structured trigger with decision context, participants, and priority score.

**Voice Interview Engine (VAPI.ai)** schedules and conducts a short AI-led voice interview. VAPI manages telephony, STT, the conversational LLM, and TTS. The custom engineering is the system prompt and FSM state design — not the infrastructure. Output: raw audio, timestamped transcript, participant metadata.

**Ontology Reasoning & Structuring** is the intellectual core. It converts the raw transcript into a typed, confidence-scored graph of entities and relationships, resolves them against the existing graph, validates against a formal ontology, and persists to Neo4j. Output: graph nodes and edges with full provenance.

**Client Intelligence Dashboard** surfaces the judgement graph as explorable intelligence. This is the partner-facing product. Output: actionable intelligence, navigable by non-technical consulting partners.

---

## End-to-End Data Flow

The clearest way to understand the system is to follow a single event through it.

```
01  Jira: "Project Aurora — vendor shortlist" ticket status changes → Done

02  n8n Jira connector receives webhook
    n8n LLM node (Claude Haiku): "is this a decision event?" → confidence: 0.82
    n8n dedup node checks Redis → not seen before → passes
    n8n HTTP node calls VAPI API: schedule interview with Sarah (decision-maker)

03  VAPI sends calendar invite + consent confirmation to Sarah
    Interview scheduled for next business day (async, not immediate)

04  Interview begins: VAPI FSM traverses Intro → Core Probe → Uncertainty Probe
    Deepgram STT streams in real time → LLM receives rolling context
    LLM probes: "What alternatives did you consider?" / "What were you uncertain about?"
    Interview completes in ~12 minutes

05  VAPI completion webhook fires → n8n receives transcript + metadata
    n8n HTTP node forwards transcript to Ontology Reasoning service
    Raw audio stored to S3 (encrypted, tagged with retention policy)

06  Ontology Reasoning pipeline activates:
    — LLM extraction (Claude structured output): 1 Decision, 3 Persons, 1 Risk, 2 Alternatives
    — OWL validation: constraints satisfied
    — Entity resolution: "Sarah Jenkins" → matched to existing Person node (email, conf: 1.0)
    — "Vendor W" → unresolved → new node created, flagged for analyst review queue
    — 11 edges created, each with confidence score + verbatim phrase

07  Neo4j graph updated. Pre-computed aggregations refreshed.
    Interviewee receives structured summary (participation incentive — see Critical Insights).

08  Dashboard surfaces:
    "Vendor Shortlist  |  Sarah Jenkins  |
     Influenced by: Q4 board review (conf: 0.91)
     Rejected: Vendor W  ← EU compliance cost (conf: 0.85)
     Acknowledged risk: 3-year lock-in (severity: HIGH, unmitigated)"
```

Each step produces a durable artefact. The system is append-only: no step overwrites prior state.

---

## Module Breakdown

### 1. Signal Detection — built on n8n

**Role:** Identify moments where a consequential decision has occurred across the firm's existing tooling, and trigger an interview.

**What a custom build would actually require:**

Before justifying the n8n choice, it is worth being specific about what building this module from scratch entails — because the scope is routinely underestimated.

| Component | What it involves | Days |
|-----------|-----------------|------|
| Jira adapter | Webhook receiver, HMAC validation, payload parsing, field mapping | 2–3 |
| Salesforce adapter | OAuth 2.0 flow, Streaming API / Change Data Capture subscription (not a simple webhook) | 4–5 |
| Slack adapter | Signing secret validation, URL verification challenge, event parsing | 2 |
| Additional adapters | Zoho, Linear, Asana, etc. — each has its own auth model | 2–3 each |
| Token refresh service | Background job to silently refresh SF OAuth tokens (expire hourly); encrypted storage in secrets manager | 2 |
| Redis dedup | Idempotency keys with TTL; webhooks fire twice at enterprise scale — this is not theoretical | 1–2 |
| LLM classification service | Separate microservice, rate limiting, retry with backoff, fallback behaviour | 2 |
| Message queue | Pub/Sub or BullMQ; dead-letter queue; replay capability | 2–3 |
| Observability | Per-connector health metrics, lag alerts, silent-failure detection | 2–3 |
| Config DB + API | Per-client settings: which integrations active, thresholds, contact mappings | 2 |
| Testing + debugging | — | 3–4 |
| **Total** | | **~26–33 days** |

That is 5–7 weeks of backend engineering to receive events reliably. None of it is differentiated. With n8n, the equivalent is **4–5 days** of workflow configuration. That is the case for using it at MVP.

**What n8n provides out of the box:**
- **400+ maintained native connectors** — Jira, Salesforce, Slack, Zoho, Linear, HubSpot, Outlook — no custom OAuth flows, no API versioning maintenance
- **LLM nodes** — call Claude/OpenAI inline; classification becomes a workflow node, not a microservice
- **Built-in dedup and retry** — idempotency, dead-letter, error alerting handled natively
- **Self-hostable** — deploy to GCP Cloud Run or the client's own VPC; data residency addressed from day one
- **Visual workflow builder** — ops teams can adjust trigger thresholds without code deploys

**Per-workflow structure (same pattern for every integration):**

```
[Webhook node]  ← unique URL auto-generated by n8n per workflow instance
      ↓
[Validate + normalise]  ← integration-specific field mapping
      ↓
[Set client context]  ← injects client_id, org_id as static values
      ↓
[LLM classification node]  ← "is this a decision event?" → {type, confidence}
      ↓
[IF confidence ≥ threshold]
      ├── YES → [Identify participants] → [HTTP: call VAPI API]
      │                                         ↓
      │                                  [Postgres: log event]
      └── NO  → [Postgres: log + discard]
```

**Handling multiple clients with different tool stacks:**

This is the real operational challenge. Client A uses Slack + Jira. Client B uses Zoho CRM. Client C has a custom internal tool. The solution is a **Connector Library + Provisioning Service** pattern.

```
Connector Library (templates you maintain in n8n)
  ├── template-jira.json
  ├── template-slack.json
  ├── template-salesforce.json
  ├── template-zoho.json
  └── template-generic-webhook.json  ← for any client tool that can POST JSON

Provisioning Service (thin custom code, ~600–800 lines)
  ├── POST /clients/{id}/integrations
  │     → calls n8n API to instantiate the relevant template
  │     → injects client credentials into n8n credential store
  │     → returns the unique webhook URL to register with the client's tool
  └── Postgres: { client_id, integration_type, n8n_workflow_id,
                  webhook_url, threshold, active }
```

**Onboarding Client A (Slack + Jira):**
1. Provisioning service instantiates `template-jira.json` for Client A → n8n returns `webhook/a1b2/jira`
2. Register that URL in Client A's Jira project settings — done
3. Same for Slack → `webhook/a1b2/slack`
4. Two isolated workflows, both tagged `client_id: "clientA"`, both feeding the same downstream pipeline

**Onboarding Client B (Zoho CRM):**
1. Instantiate `template-zoho.json` with Client B credentials → completely isolated from Client A

**Client C has a custom internal tool with no connector:**
- **Option 1 (preferred):** use `template-generic-webhook.json` — document the expected JSON schema, Client C's tool posts to it. Covers most cases where any webhook capability exists.
- **Option 2:** build a custom n8n node for Client C's platform; it joins the connector library for future clients on the same tool.
- **Option 3:** polling — n8n Schedule trigger + HTTP node polls Client C's API every 5–15 min. Less real-time, but workable for lower-velocity decision environments.

**Honest limitations of this approach:**
- n8n is not designed as a multi-tenant SaaS platform. All client workflows share one instance by default — a crashing workflow can affect others. Mitigate with n8n queue mode + multiple workers; for enterprise clients who demand isolation, run a dedicated n8n instance per client in their VPC.
- With 20 clients × 3 integrations = 60 active workflows. Manageable operationally, but the provisioning service needs clean naming conventions and a deactivation path from day one.

**Key design decision:** Default to a conservative classification threshold. A missed signal means a missed interview — recoverable. A false-positive means an unnecessary interview — this directly degrades participation rates and partner trust. Threshold must be configurable per client and per integration type, and tunable without a code deploy (n8n node parameter, not a hardcoded constant).

**When to migrate off n8n:** When workflows exceed ~40 nodes per integration, you serve 50+ concurrent clients, or you need custom ML classification beyond LLM prompting. n8n's workflow graph becomes the specification for the replacement service — the migration path is natural.

---

### 2. Voice Interview Engine — built on VAPI.ai

**Role:** Conduct a short, natural AI-led voice conversation that captures the human context, reasoning, and subtext behind a flagged decision.

**Why VAPI as a wrapper:**

VAPI handles telephony, Deepgram STT, LLM orchestration, ElevenLabs TTS, and webhook callbacks under one managed API. The custom engineering is entirely in: (1) the interview system prompt, (2) the FSM state design, and (3) the VAPI completion webhook handler that forwards the transcript to Module 3. Everything else is configuration.

**Interview FSM:**

```
Intro ──▶ Context Framing ──▶ Core Decision Probe
                                      │
                               ┌──────┴───────┐
                       Uncertainty Probe  Alternative Probe
                               └──────┬───────┘
                                      │  (recurse if rich response)
                                      ▼
                                   Wrap-up ──▶ VAPI webhook ──▶ n8n
```

The FSM is not a rigid script. The LLM selects candidate probes based on what the interviewee has and hasn't yet disclosed. If an uncertainty probe yields a rich response, the FSM recurses before moving on. The three most valuable probes are: *"What did you consider that you didn't choose?"*, *"What were you most uncertain about?"*, and *"What would have changed your decision?"* — these must be designed into the FSM explicitly, not improvised.

**Technology within VAPI:**
- STT: Deepgram (better domain vocabulary accuracy than Whisper; streaming latency critical)
- LLM: Claude Opus or GPT-4o (capable enough to recognise hedging, probe gaps, avoid circular questions)
- TTS: ElevenLabs (voice quality degrades disclosure quality if robotic)

**Latency target:** <1.2s end-to-end (STT + LLM + TTS + network). Acceptable for interview cadence; interviews tolerate deliberate pause in a way that reactive voice agents cannot.

**Migration path:** VAPI for speed-to-market. Migrate to PipeCat (Daily.co) if cost or LLM control becomes a constraint — same architecture, self-orchestrated, ~40% lower platform cost, higher engineering overhead.

---

### 3. Ontology Reasoning & Structuring

**Role:** Convert a raw interview transcript into a typed, confidence-scored graph of artefacts and relationships that integrates with the existing judgement graph.

**Architecture pattern:** Two-layer extraction pipeline.

```
Transcript
    │
    ▼
[Layer 1: Pragmatic Extraction]
LLM (Claude structured output) → candidate nodes + edges with confidence scores
    │
    ▼
[Layer 2: Formal Validation]
OWL/RDF reasoner → constraint check, contradiction detection, inference
    │
    ▼
[Entity Resolution — 3-pass]
1. Exact ID match (email, employee ID from source system)
2. LLM semantic match with confidence score
3. Graph topology reinforcement (shared relationship partners)
    │
    ▼
Neo4j Graph (append-only) + Analyst Review Queue (low-confidence items)
```

**The dual-ontology explained:**
- **Formal ontology (OWL):** defines valid node types and relationship constraints as computable axioms. Detects: "this Decision has no MADE_BY edge" or "two conflicting causal claims about the same event." High-precision, lower recall. Runs as a batch validation pass, not real-time.
- **Pragmatic ontology (JSON schema + LLM):** extracts the messy, uncertain real-world content from transcript text. Stores with confidence scores rather than asserting binary truth. Lower precision, higher recall. Everything below the confidence threshold feeds the analyst review queue.

**Entity resolution — why it's hard:** "Sarah Jenkins", "S. Jenkins", "the VP of Procurement", and "Sarah from procurement" are the same person. The 3-pass strategy resolves this systematically. All resolution decisions are stored as `RESOLVED_TO {confidence, matched_attributes[]}` edges with human-override capability — the graph records how it knows what it knows.

**Technology:**
- Python extraction service (Claude structured output via function calling)
- RDFlib + Apache Jena for OWL constraint validation (batch)
- Neo4j Aura (managed) for graph storage
- pgvector (Postgres) for embedding-based entity similarity search

---

### 4. Client Intelligence Dashboard

**Role:** Make the judgement graph navigable and queryable for partner-level users.

**Architecture pattern:** Curated API over pre-computed aggregations → React frontend with graph visualisation.

**Technology:**
- Next.js + ECharts for graph rendering (handles 1k+ nodes; force-directed layout)
- Backend: Node.js/Python service exposing Cypher queries through typed API routes
- Two graph modes: **Consensus Graph** (analyst-reviewed, high confidence) as default; **Assertion Graph** (raw LLM extraction with confidence signals) for knowledge engineers
- Natural language query interface: LLM translates NL → Cypher, returns structured results

**Key views:**

| View | What It Answers |
|------|----------------|
| Decision Timeline | What decisions were made, when, by whom |
| Reasoning Chain | Why was X decided? What influenced it? |
| Influence Network | Who shapes decisions in this firm, directly and indirectly? |
| Knowledge Gap Map | Which decisions have low interview coverage or low confidence? |
| Alternative History | What was rejected and why — across all decisions |

---

## UX as a Cross-Cutting Concern

UX is not a Module 4 problem. There are four distinct user surfaces across the system, and each one failing quietly undermines a different layer of the product.

| Surface | Who uses it | Core UX need |
|---------|-------------|--------------|
| **Signal config** | Technical admin / ops | Visual workflow builder (n8n provides this); signal review feed showing recent classifications with override capability; per-connector health status |
| **Interviewee experience** | Consulting partner being interviewed | Natural voice conversation (<1.2s latency); appropriate interview length (10–15 min); immediate value return — structured summary of their reasoning delivered after the call |
| **Extraction review** | Knowledge engineer / analyst | Queue of flagged low-confidence extractions; each item shows the candidate node/edge *alongside* the verbatim transcript quote it was extracted from; one-click confirm/correct/reject; entity merge/split UI for resolution conflicts |
| **Intelligence** | Senior partner / client | Graph exploration without needing to understand graph databases; plain-language answers to plain-language questions; confidence indicators that build rather than undermine trust |

The **extraction review surface** is the one most likely to be underestimated in planning. It is the quality gateway for the entire graph — if it is painful to use, analysts skip it, errors compound, and partners stop trusting the output. The interaction pattern is exactly what the Phase 2 prototype demonstrated: click an extracted artefact → see the exact transcript quote it came from. That traceability is not a nice-to-have; it is what makes the review workflow fast enough to actually be used.

---

## Where the Complexity Lives

Not all of this is equally hard. Here is an honest ranking.

### Rank 1: Ontology Reasoning & Structuring — *genuinely difficult*

This is the module with the most fundamental unknowns. Entity resolution at scale breaks naive approaches. Temporal entity identity — "Is the person who was VP in Q1 the same node as the person who is EVP in Q3?" — compounds across hundreds of interviews and is a research-level graph problem. The dual-ontology alignment will surface logical contradictions that the data naturally contains (different interviewees give conflicting accounts of the same decision). There is no off-the-shelf solution. Plan for this to be the primary R&D investment in year one.

### Rank 2: Voice Interview Engine — *technically manageable, behaviourally risky*

VAPI + Deepgram + a capable LLM is a deployable stack today. The hard part is not the infrastructure — it's the quality of the conversation. A system prompt that extracts rich epistemic content while feeling like a natural 12-minute conversation is non-trivial and requires substantial iteration on real transcripts. Compliance surface area (recording consent, GDPR data residency, retention policies by jurisdiction) must be designed in, not bolted on.

### Rank 3: Signal Detection — *operationally demanding, not technically novel*

With n8n, the integration patterns are largely handled. The genuine difficulty shifts to signal quality: calibrating "what is a decision event?" for each client's specific workflow takes data and iteration. False positives are more damaging than missed signals. n8n's visual workflow builder makes threshold adjustment accessible to non-engineers, which matters for client onboarding velocity.

### Rank 4: Client Intelligence Dashboard — *tractable*

Graph visualisation is solved. Query patterns are knowable in advance. The main risk is UX design for non-technical consulting partners — making graph data feel like *intelligence* rather than a database UI. Design problem, not engineering problem.

---

## Data Model

### Core Node Types

| Node | Key Attributes |
|------|----------------|
| `Decision` | id, title, category, business_impact, reversibility, source_system_id, interview_count |
| `Person` | id, name, email, title, department, role_valid_from, role_valid_to |
| `Alternative` | id, title, reason_rejected, confidence |
| `Risk` | id, description, severity, acknowledged_by_count |
| `Conversation` | id, type, participants[], created_at, duration_minutes |
| `Interview` | id, decision_id, transcript, confidence_score, consent_given, storage_region, retention_expires_at |
| `Reasoning_Chain` | id, interview_id, narrative, entities_involved[], confidence |

### Core Edge Types

| Edge | Key Attributes |
|------|----------------|
| `MADE_BY` | confidence, role_at_decision |
| `INFLUENCED_BY` | confidence, valid_from, valid_to, type (CAUSE/CONTEXT/CONSTRAINT), phrase (verbatim) |
| `CONSIDERED_ALTERNATIVE` | rejected_reason, confidence |
| `ACKNOWLEDGES_RISK` | severity_believed, mitigation_plan |
| `PARTICIPATED_IN` | role |
| `RESOLVED_TO` | confidence, matched_attributes[], overridden_by (analyst id if corrected) |

### Three Schema Principles

**1. Confidence on every edge.** Not boolean. `0.65` is richer than `null`. This is the primary signal for analyst review queues, dashboard confidence indicators, and graph query filtering.

**2. Bi-temporal fields throughout.** Every relationship has `valid_from` / `valid_to`. Enables temporal queries — "show me the graph as the firm understood it in Q3 2024" — which become critical as the graph ages and beliefs are revised.

**3. Full provenance.** `phrase` (verbatim transcript quote) on influence edges. `source_system_id` on decisions. `interview_id` on every extraction. Nothing in the graph is unattributed.

### Temporal Query Example (Neo4j Cypher)

```cypher
MATCH (d:Decision)-[r:INFLUENCED_BY]->(e)
WHERE r.valid_from <= $as_of_date
  AND (r.valid_to IS NULL OR r.valid_to >= $as_of_date)
  AND r.confidence >= 0.7
RETURN d, r, e
ORDER BY r.confidence DESC
```

---

## Technology Recommendations

| Module | MVP Stack | Rationale |
|--------|-----------|-----------|
| Signal Detection | **n8n** (self-hosted on GCP) | 400+ native connectors; LLM nodes; retry/dedup built in; ~26–33 days custom vs. ~4–5 days with n8n |
| Voice Interview | **VAPI.ai** · Deepgram · Claude Opus · ElevenLabs | Managed runtime; custom code is prompt + FSM only; migrate to PipeCat post-MVP if needed |
| Ontology Reasoning | Python · RDFlib · Claude structured output · **Neo4j Aura** | Managed graph removes ops burden; Cypher is excellent for pattern queries |
| Dashboard | Next.js · ECharts · Cypher API | Graph rendering handles 1k+ nodes; proven stack |
| Infrastructure | GCP Cloud Run · Cloud Storage · Cloud SQL | Stateless services; straightforward path to enterprise VPC/on-prem deployment |

**On graph database choice:** Neo4j Aura is the right MVP decision — managed, mature Cypher, APOC library for graph algorithms. Migrate to ArangoDB if you need multi-model (graph + document in one query) at scale. Avoid TigerGraph until the data volume justifies the cost.

---

## Implementation Reference

Two snippets showing the system's critical handoffs.

**Module 3 — extraction pipeline core loop (Python)**

```python
# services/extract.py
async def extract_graph(transcript: str, client_id: str) -> ExtractionResult:
    response = await anthropic.messages.create(
        model="claude-opus-4-6",
        max_tokens=4096,
        tools=[GRAPH_EXTRACTION_TOOL],    # typed tool: nodes[], edges[], confidence[]
        messages=[{"role": "user", "content": PROMPT.format(transcript=transcript)}]
    )
    raw    = response.content[0].input   # structured output via tool_use block
    graph  = GraphSchema(**raw)          # Pydantic: validates node types, edge types
    scored = await score_edges(graph)    # heuristic + LLM second-pass confidence
    return await resolve_entities(scored, client_id)  # 3-pass entity resolution
```

`GRAPH_EXTRACTION_TOOL` defines the full node/edge schema as a typed JSON tool — the LLM must populate the schema, it cannot return free-form text. Confidence scores are elicited in a separate second pass, not inferred from the extraction itself.

**Module 2 → 3 handoff — VAPI completion webhook (Python/FastAPI)**

```python
# app/api/webhooks.py
@router.post("/webhooks/vapi/{client_id}")
async def vapi_complete(client_id: str, payload: VAPIWebhook):
    if payload.type != "end-of-call-report":
        return {"status": "ignored"}

    transcript = payload.artifact.transcript
    result     = await extract_graph(transcript, client_id)
    await neo4j.merge_graph(result, client_id)
    await notify_interviewee(payload.call.customer.number, result.summary)
    return {"status": "processed", "nodes": len(result.nodes), "edges": len(result.edges)}
```

`notify_interviewee` sends the interviewee their structured reasoning summary immediately after the call — the participation incentive from Critical Insights. It reuses `result.summary`, a natural output of the extraction pipeline at no extra cost.

---

## Critical Insight: The Epistemics Problem

### What most knowledge management systems get wrong

Most KM tools capture **what was decided**: "We chose vendor X. We hired Sarah. We deprioritised market Y." The resulting knowledge base is queryable but not particularly valuable — a sophisticated CRM at best.

The real asset in consulting is not what was decided. It is **how the decision was made**: the alternatives considered and rejected, the risks acknowledged, the things the team was explicitly uncertain about, and the confidence behind each causal claim. This is the epistemic context of a decision. It is what makes "we chose vendor X" either a confident, well-reasoned strategic move or a panicked choice with three better options ignored.

Current LLM extraction pipelines default to confident assertions. They extract `(Decision)──[CHOSE]──▶(Vendor X)` reliably. But that graph is flat.

### What the graph should actually look like

```
(Decision: "Vendor Shortlist — Q4")
  ──[INFLUENCED_BY {conf: 0.91, type: CAUSE}]──▶ (Conversation: "Board review, Sep 14")
  ──[INFLUENCED_BY {conf: 0.72, type: CONSTRAINT}]──▶ (Risk: "EU data residency requirement")
  ──[CONSIDERED_ALTERNATIVE]──▶ (Alternative: "Vendor W")
       └──[DEFEATED_BECAUSE]──▶ (Reason: "EU compliance cost prohibitive")
  ──[ACKNOWLEDGES_RISK {severity: HIGH}]──▶ (Risk: "3-year contractual lock-in")
  ──[MADE_BY {role: "accountable", conf: 1.0}]──▶ (Person: "Sarah Jenkins")
  ──[MADE_BY {role: "advocated-against", conf: 0.7}]──▶ (Person: "Tom Walsh")
```

This enables qualitatively different queries:
- *"Show me all decisions where a HIGH severity risk was acknowledged but has no recorded mitigation."*
- *"How many times has this firm rejected a vendor for EU compliance reasons? What happened next?"*
- *"Which decisions had significant internal disagreement — where a senior person advocated against the outcome?"*

These are queries a consulting partner will pay for. They are impossible on a system that only records outcomes.

### The architectural implication

Three requirements follow from this:

**1. Schema:** `Alternative`, `Uncertainty`, and `Acknowledged_Risk` must be first-class nodes, not metadata fields. Edges like `CONSIDERED_ALTERNATIVE` and `DEFEATED_BECAUSE` must be typed and confidence-scored.

**2. Interview design:** The FSM must explicitly include uncertainty and alternative probes. The three most valuable questions are not "what happened?" but: *"What did you consider that you didn't choose?"*, *"What were you most uncertain about?"*, and *"What would have changed your decision?"* These must be designed into FSM state transitions — not left to ad-hoc LLM improvisation.

**3. Extraction prompt:** The structuring LLM must be instructed to extract absence and uncertainty, not just presence. A Decision node with no `CONSIDERED_ALTERNATIVE` edges should be flagged as potentially incomplete — not silently accepted.

The moat is not the graph of what firms decided. It is the graph of how they reason. Get the schema right early; retrofitting epistemic structure onto an existing graph is expensive.

---

### Secondary Insight: The Interview Is a Product, Not a Data Pipe

Participation is the silent dependency of the entire system. If consultants treat the interview as a burden — an AI interrogation that extracts value without returning any — participation rates erode and the graph stays sparse.

The interview engine should deliver immediate value back to the interviewee: at the end of every call, return a structured summary — "here is what we captured about your reasoning, ready to share with your team." This transforms the interview from extraction to reflection. The interviewee gets a free, AI-structured synthesis of their own thinking; the firm gets the graph. It is a participation incentive that compounds over time and costs almost nothing to build — it is a natural output of the structuring pipeline re-routed to the participant.

Design this in from the first interview. Do not add it retroactively when participation numbers disappoint.

---

## Appendix: Enterprise Architecture Notes

**Data sovereignty:** Consulting firms are paranoid about strategic data leaving their network. Some interview content will touch legally privileged material. The architecture must support: (a) per-client data residency; (b) on-premise deployment for the most sensitive clients — n8n's self-hosted model supports this from day one; (c) fine-grained deletion — if an interview is purged for compliance, downstream graph edges must be tombstoned, not orphaned. Design the data lineage model before the first enterprise procurement review.

**Cold start:** The graph is most valuable when dense. Early adopters see a sparse, low-value graph. Mitigate by building a **retrospective interview prioritisation** feature: ingest 12 months of historical Jira/Salesforce data, rank the top 20 highest-impact decisions by revenue and stakeholder count, and use those as the first interview batch. A new client gets a populated graph in week two rather than month six.

**Analyst feedback loop:** LLM extraction is not perfect. At scale, unreviewed errors compound. Every graph element must support analyst rating (correct / incorrect / unsure). Corrections feed back as training signal. Build the reconciliation interface early — it is the quality mechanism that keeps the graph trustworthy as the firm begins relying on it for real decisions.

---

*Document prepared February 2026.*
