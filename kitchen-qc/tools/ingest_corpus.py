"""Ingest korpus SOP/halal nyata (AT-10) — idempoten, tanpa TestClient.

DB test (mealqc) dan live (mealqc_live) dipisah: script ini memakai
DATABASE_URL dari env, jadi korpus live tidak terhapus fixture pytest.
Provider embed harus terdaftar di registry (`POST /v1/providers` atau
INSERT langsung) sebelum menjalankan; key hanya dari env (P2).

Pemakaian:
    OPENROUTER_KEY=... DATABASE_URL=postgresql://.../mealqc_live \
      .venv/bin/python kitchen-qc/tools/ingest_corpus.py \
      /app/corpus.json [--tenant _] [--version v1]

Format corpus.json sama dengan seed AT-10:
    {"doc_title": "...", "version": "v1", "pages": [1,2,...], "content": "..."}
"""
from __future__ import annotations

import json
import os
import sys
import urllib.request
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import store  # noqa: E402


def _embed(texts: list[str], *, model: str, api_key: str) -> list[list[float]]:
    req = urllib.request.Request(
        "https://openrouter.ai/api/v1/embeddings",
        data=json.dumps({"model": model, "input": texts}).encode(),
        headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        data = json.loads(resp.read())
    return [d["embedding"] for d in sorted(data["data"], key=lambda x: x["index"])]


def ingest(path: Path, *, tenant: str = "_", version: str | None = None) -> dict:
    doc = json.loads(path.read_text(encoding="utf-8"))
    conn = store.connect()
    try:
        from app import providers as prov
        row = prov.resolve(conn, "embed")
        api_key = row.get("api_key") or ""
        model = row.get("model") or ""
        if not api_key or not model:
            raise SystemExit(f"provider embed tidak terdaftar: {row!r}")
    finally:
        conn.close()

    content = (doc.get("content") or "").strip()
    if not content:
        raise SystemExit(f"{path}: content kosong")
    pages = doc.get("pages") or []
    chunks, offset, idx = [], 0, 0
    size, overlap, step = 512, 64, 448
    while offset < len(content):
        page = int(pages[idx]) if pages and idx < len(pages) else 1
        chunks.append({"text": content[offset:offset + size], "page": page})
        offset += step
        idx += 1

    vectors = _embed([c["text"] for c in chunks], model=model, api_key=api_key)
    doc_id = uuid.uuid4().hex
    conn = store.connect()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "INSERT INTO sop_documents(id,doc_title,version,uploaded_at,tenant_id,sppg_id)"
                " VALUES (%s,%s,%s,now(),%s,NULL)",
                (doc_id, doc["doc_title"], version or doc.get("version", "v1"), tenant))
            for i, (ch, vec) in enumerate(zip(chunks, vectors)):
                vec_lit = "[" + ",".join(str(v) for v in vec) + "]"
                cur.execute(
                    "INSERT INTO sop_chunks(id,doc_id,page,content,embedding,model,tenant_id,sppg_id)"
                    " VALUES (%s,%s,%s,%s,%s::vector,%s,%s,NULL)",
                    (f"{doc_id}-c{i}", doc_id, ch["page"], ch["text"], vec_lit, model, tenant))
        conn.commit()
    finally:
        conn.close()
    return {"doc_id": doc_id, "chunks": len(chunks), "model": model}


def main() -> None:
    if len(sys.argv) < 2:
        raise SystemExit("pakai: ingest_corpus.py <corpus.json> [--tenant _] [--version v1]")
    path = Path(sys.argv[1])
    tenant = "_"
    version = None
    args = sys.argv[2:]
    for i in range(0, len(args), 2):
        if args[i] == "--tenant" and i + 1 < len(args):
            tenant = args[i + 1]
        elif args[i] == "--version" and i + 1 < len(args):
            version = args[i + 1]
    print(json.dumps(ingest(path, tenant=tenant, version=version), ensure_ascii=False))


if __name__ == "__main__":
    main()
