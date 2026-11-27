---
name: vultr-inference-core
description: >-
  Vultr Serverless Inference API — core LLM domain: chat completions, chat RAG,
  Anthropic messages, streaming responses API (create/get/delete), SystemOne
  decision routing, model discovery & dynamic model selection, usage, health,
  and webhook secret management with HMAC signature verification. Use when the
  caller wants to run an LLM prompt, choose a Vultr model, route a decision,
  check cluster/model/usage status, verify a webhook X-Vultr-Signature header,
  or answer chat / chat RAG / messages / responses requests against
  https://api.vultrinference.com/v1 with the VULTR_INFERENCE_API_KEY or KEY
  credential. Triggers: vultr chat, vultr models, vultr usage, vultr health,
  vultr webhooks, vultr responses, vultr systemone, vultr inference.
license: MIT
allowed-tools: bash
---

# Vultr Inference — Core (chat, messages, responses, systemone, webhooks)

Wraps the core LLM endpoints of the Vultr Inference API (48 endpoints total
across all skills; this skill covers 16). Deterministic usage only: pick models
by **querying `/models` first**, never by guessing an ID.

## Credential & rules

- Key: `VULTR_INFERENCE_API_KEY` or `KEY` (env or `.env`). Scripts load `.env`
  from the project or the skill directory automatically. **Never print the key.**
- API base: `https://api.vultrinference.com/v1`.
- Endpoints marked auth-free (model lists & audio voices) answer without a key.
- Every request failure returns structured `{"error": {...}}` on stderr, exit 1.
  A `401` means the key is wrong — do not retry with the same key.

## Scripts

All commands below run from the project root with `python3` (stdlib only, zero
deps; `uv run` also works). CLI: `.opencode/skills/vultr-inference-core/scripts/vultr_cli.py`,
shared client: `scripts/vultr_api.py` (also imported by the RAG and media skills).

When in doubt, ask the script: `python3 vultr_cli.py <subcommand> --help`.

## 1. Model discovery (always first)

Pick the model dynamically from the live catalog:

```bash
vultr_cli.py models list --format openrouter   # id, price, context, input/output modalities
vultr_cli.py models count                      # quick sanity + smoke test
vultr_cli.py models get <model-id>             # full single-model detail
vultr_cli.py models all                        # every model
vultr_cli.py models slug <author> <slug>       # canonical Vultr lookup
```

Read `./models.md` in the vult-openapi mirror for the catalog, but **verify the
ID exists** before using it; IDs drift (e.g. `deepseek-v4.1-flash-1017`).

Good default chat models: `deepseek-v4.1-flash-1017` (fast MoE, 1M ctx, tool
calling). Always confirm `supported_parameters` (reasoning/tools) on the model
entry before sending tools, and respect `max_tokens` limits.

## 2. Chat completions (OpenAI-compatible)

Simple single-turn (max 100 tokens so it stays fast):

```bash
vultr_cli.py chat --model <id> --message "Summarize the release in 3 bullets"
```

Full control via `--data` JSON (array messages, tools, reasoning_effort,
temperature, response_format...):

```bash
vultr_cli.py chat --data '{
  "model": "<id>",
  "messages": [{"role":"system","content":"You are terse."},
               {"role":"user","content":"Explain HTTP 429 in one line."}],
  "max_tokens": 200,
  "reasoning_effort": "medium",
  "tools": [{"type":"function","function":{
     "name":"get_weather","description":"current weather for a city",
     "parameters":{"type":"object","properties":{"city":{"type":"string"}}}}}]}'
```

Streaming (SSE, one `data:` line per event, finishing `[DONE]`):

```bash
vultr_cli.py chat --model <id> --message "Count to 10" --stream
```

## 3. Chat RAG (grounded answers over a vector store)

Requires `collection` (a vector-store name created with the RAG skill),
`model`, `messages`:

```bash
# after: (rag) upload file -> vector-store create -> files/items add
vultr_cli.py chat-rag --collection my-kb --model <id> --message "What does the handbook say about pTO?"
# or full payload:
vultr_cli.py chat-rag --data '{"collection":"my-kb","model":"<id>",
  "messages":[{"role":"user","content":"..."}]}'
```

Use RAG instead of plain chat whenever the answer must be grounded in user
documents; pair with retrieval (`rag_ops.py vector-store search`, rerank) for
best precision.

## 4. Messages (Anthropic-compatible)

Same endpoints are reachable in Anthropic shape; the script sends
`anthropic-version: 2023-06-01`. Body requires `model`, `max_tokens`, `messages`.

```bash
vultr_cli.py messages --model <id> --max-tokens 256 --message "Hello"
vultr_cli.py messages --data '{"model":"<id>","max_tokens":256,
  "messages":[{"role":"user","content":"Hi"}],"system":"You are helpful."}'
vultr_cli.py messages --model <id> --max-tokens 256 --message "Count to 5" --stream
```

## 5. Responses API (stateful, multi-turn, tools)

`POST /responses` returns an `id`; keep `store:true` to continue the
conversation with `previous_response_id`.

```bash
# create (input required): quick prompt
vultr_cli.py responses create --data '{"model":"<id>","store":true,"input":"My name is Ada"}'
# get id from the JSON output, then continue:
vultr_cli.py responses create --data '{"model":"<id>","store":true,
  "previous_response_id":"<rsp_id>","input":"And my job?"}'
vultr_cli.py responses get <rsp_id>
vultr_cli.py responses delete <rsp_id>            # destructive: confirm first
vultr_cli.py responses create --data '{"input":"..."}' --stream
```

`input` is a string or an array of `{"type":"input_text"|"input_image"|"function_call_output", ...}`.

## 6. SystemOne (typed decision routing)

Answer typed questions (`noul`/`choice`/`score`, plus `Box` for images) about a
`state` with a decision model. Body: `model`, `state`, `questions` (all
required).

```bash
vultr_cli.py systemone --data '{
  "model": "clef",
  "state": {"ticket": "Everything is down and we have a demo at noon."},
  "questions": {
    "urgent":   {"type":"noul",   "instructions":"Is this incident urgent?"},
    "severity": {"type":"score",  "instructions":"Rate severity 1-10", "levels":["low","mid","high"], "criteria":"..."}
  }}'
```

With image assets (TypeSafe multipart shape) — needs
`--danger-zone-images` and `REF=PATH` pairs:

```bash
vultr_cli.py systemone --data '{"model":"clef","state":"<img-ref> is the scene",
  "questions":{"box":{"type":"box","instructions":"Where is the hazard?","target":"<img-ref>"}}}' 
  --danger-zone-images --assets uuid1=/path/scene.jpg
```

Notes: >64 questions need a coordinated rollout; bodies ≤32 MB; compression
via `Content-Encoding` is accepted but our CLI sends uncompressed.

## 7. Usage & health

```bash
vultr_cli.py usage    # current + previous month token/unit usage
vultr_cli.py health   # cluster status — first thing to check before debugging
```

## 8. Webhooks (secret + HMAC verification)

Job events (videos/music) POST to your `callback_url` as
`{type, created_at, data}` with `X-Vultr-Signature: t=<unix>,v1=<hex>` and
`X-Vultr-Idempotency-Key`. Secret is separate from the API key.

```bash
vultr_cli.py webhooks secret
vultr_cli.py webhooks rotate          # previous secret keeps signing 24h
```

Verify a delivery offline (HMAC-SHA256 over `"<t>.<raw body>"`, whole secret
incl. `whsec_` prefix, timestamp tolerance default 300 s):

```bash
# body must be the RAW request body (before JSON parsing)
vultr_cli.py webhooks verify --header "t=1790000000,v1=5257a869..." --body webhook_body.json
vultr_cli.py webhooks verify --header "t=1790000000,v1=5257a869..." --body webhook_body.json --secret "$VULTR_WEBHOOK_SECRET"
echo '{"type":"video.generation.completed","created_at":1790000000,"data":{}}' | \
  vultr_cli.py webhooks verify --header "t=1790000000,v1=..." --secret whsec_...
```

Exit code 0 = valid, 1 = invalid/expired. Server-side pattern
(`concepts/webhooks.md`): answer 2xx within 10 s, dedupe by idempotency key,
trust the job `status` not arrival order.

## SMOKE TESTS (read-only, cheap)

Any of these prove the credential + connectivity without consuming quota:

```bash
vultr_cli.py health
vultr_cli.py models count
vultr_cli.py usage
vultr_cli.py models list --limit 2
```

## Do / Don't

- **Do** query `/models` before claiming a model ID exists.
- **Do** use `--stream` for long generations so the caller sees progress.
- **Do** prefer `chat-rag` over `chat` when grounding matters.
- **Don't** guess payload keys — schema lives in `openapi.json` /
  `reference/create-*.md` (e.g. chat-completion-request-payload).
- **Don't** print the API key or webhook secret to stdout or logs.
- **Don't** retry a 401; fix the credential.