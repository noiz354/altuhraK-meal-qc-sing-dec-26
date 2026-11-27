---
name: vultr-inference-rag
description: >-
  Vultr Serverless Inference API — Retrieval-Augmented Generation domain:
  document upload & file management (POST/GET/DELETE /files), embeddings
  creation and embedding model listing, rerank, and the complete vector store
  API (create/list/get/update/delete stores, add/list/get/update/delete items,
  add/list/get/delete store files, semantic search) — the 15 vector store
  endpoints. Use when the caller wants to build an end-to-end RAG pipeline
  (upload file -> create vector store -> add items -> semantic search -> rerank
  -> grounded chat RAG), query a knowledge base, embed or rerank documents
  against https://api.vultrinference.com/v1 with the VULTR_INFERENCE_API_KEY or
  KEY credential. Triggers: vultr rag, vultr vector store, vultr embeddings,
  vultr rerank, vultr files, vultr knowledge base, vultr search.
license: MIT
allowed-tools: bash
---

# Vultr Inference — RAG (files, embeddings, rerank, vector store)

Wraps the 22 RAG endpoints (22 of 48 total across all skills). The whole
pipeline is one set of scripts: no SQL, no other service, no SDK dependency.

## Scripts

`python3 .opencode/skills/vultr-inference-rag/scripts/rag_ops.py <domain> <action> ...`
Sharing the core client via `vultr-inference-core/scripts/vultr_api.py`.
`rag_ops.py --help` and `<domain> --help` are authoritative.

## End-to-end RAG workflow (the canonical recipe)

```bash
RAG=python3 .opencode/skills/vultr-inference-rag/scripts/rag_ops.py

# 1. Upload the source document (multipart; type read from name then content)
$RAG files upload handbook.pdf --purpose user_data

# 2. Create a collection (vector store). Name is the `collection` for chat RAG.
$RAG vector-store create my-handbook        # -> {"id": "vs_...", "name": "my-handbook"}

# 3a. Ingest a full file into the collection (auto chunked into embeddings)
$RAG vector-store files add <vs_id> handbook.pdf
#     or 3b. Ingest raw text item-by-item
$RAG vector-store items add <vs_id> "New hires get 20 PTO days." --auto-chunk

# 4. Semantic search (top hits)
$RAG vector-store search <vs_id> "How much PTO do new hires get?"
#     (optional) rerank the hits for precision
$RAG rerank --model bge-reranker-v2-m3 --query "How much PTO?" \
            --documents "20 days." "Reimburse receipts." --top-n 5

# 5. Grounded answer over the collection
python3 .opencode/skills/vultr-inference-core/scripts/vultr_cli.py chat-rag \
  --collection my-handbook --model deepseek-v4.1-flash-1017 \
  --message "How much PTO do new hires get?"
```

## Files domain (`rag_ops.py files ...`)

| Action | Command | Notes |
|---|---|---|
| upload | `files upload <path> [--purpose user_data]` | multipart: `file`, `purpose` |
| list | `files list` | — |
| get | `files get <file_id>` | file-object status: `processing/processed/error` |
| delete | `files delete <file_id>` | destructive — confirm before running |

## Embeddings (`rag_ops.py embeddings ...`)

| Action | Command | Notes |
|---|---|---|
| models | `embeddings models` | e.g. `qwen3-embedding-4b` |
| create | `embeddings create --model <id> --input "text"` | or `--data` with `input` array, `encoding_format` (float/base64), `dimensions`, `input_type` |

## Rerank (`rag_ops.py rerank ...`)

```bash
$RAG rerank --model bge-reranker-v2-m3 --query "<q>" --documents d1 d2 d3 --top-n 2
$RAG rerank --data '{"model":"bge-reranker-v2-m3","query":"<q>",
  "documents":[{"text":"doc one"},{"text":"doc two"}],"top_n":1}'
```

Documents may be plain strings or `{"text": ...}` objects. `top_n` 1–100.
`return_documents:false` drops the echoed document.

## Vector store (15 endpoints) (`rag_ops.py vector-store ...`)

| # | Action | Command | Required | Scheme |
|---|---|---|---|---|
| 1 | create | `vector-store create <name>` | `name` | POST /vector_store |
| 2 | list | `vector-store list` | — | GET /vector_store |
| 3 | get | `vector-store get <id>` | `id` | GET /vector_store/{id} |
| 4 | update | `vector-store update <id> --data '{"name":"..."}'` | `name` | PATCH /vector_store/{id} |
| 5 | delete | `vector-store delete <id>` | `id` | DELETE /vector_store/{id} — **confirm first** |
| 6 | files add | `vector-store files add <id> <file>` | `id`,`file` | POST /vector_store/{id}/files |
| 7 | files list | `vector-store files list <id>` | `id` | GET /vector_store/{id}/files |
| 8 | files get | `vector-store files get <id> <fileid>` | both | GET /vector_store/{id}/files/{fileid} |
| 9 | files delete | `vector-store files delete <id> <fileid>` | both | DELETE .../{fileid} — destructive |
| 10 | items add | `vector-store items add <id> "<content>" [--auto-chunk] [--description d]` | `id`,`content` | POST /vector_store/{id}/items |
| 11 | items list | `vector-store items list <id>` | `id` | GET /vector_store/{id}/items |
| 12 | items get | `vector-store items get <id> <itemid>` | both | GET /vector_store/{id}/items/{itemid} |
| 13 | items update | `vector-store items update <id> <itemid> "<description>"` | all three | PATCH .../{itemid} |
| 14 | items delete | `vector-store items delete <id> <itemid>` | both | DELETE .../{itemid} — destructive |
| 15 | search | `vector-store search <id> "<query>"` | `id`,`input` | POST /vector_store/{id}/search |

(`vector-store chat <collection> <model> <prompt>` shorthands the chat-RAG call.)

### Decisions

- **File vs items**: upload a whole document as a store file (auto-split); add
  items when you have discrete chunks or need `description` control.
- **auto_chunk**: splits content into 300-token chunks with 20-token overlap —
  use for content longer than the embedding model's context.
- Store-file status cycles `enqueued -> processing -> complete`, `error` on
  failure; poll `files get`/`items list` if the collection must be ready before
  search (the API does not expose a "ready" latch — retry search with small
  backoff while ingest is in flight).

## SMOKE TESTS (read-only)

```bash
$RAG embeddings models
$RAG vector-store list          # => {"collections": []} is a PASS (live + authed)
$RAG files list
```

## Do / Don't

- **Do** find exact request schemas in `openapi.json` (`add-vector-store-item-request-payload`, etc.) rather than inventing fields.
- **Do** check `collections`/`items` output shape (`{"collections":[]}`) before assuming keys.
- **Don't** delete files/stores/items without explicit user confirmation.
- **Don't** upload >32 MB bodies or images into item content.