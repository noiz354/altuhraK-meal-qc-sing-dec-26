#!/usr/bin/env python3
"""Vultr Inference — RAG CLI: Files, Embeddings, Rerank, Vector Store (15 endpoints).

End-to-end flow: files upload -> vector_store create -> add items -> search -> rerank -> chat RAG.
Reads the API key from env/.env. Never prints it.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "vultr-inference-core" / "scripts"))
from vultr_api import (  # noqa: E402
    VultrApiError,
    add_data_arg,
    parse_data,
    print_json,
    request,
)


def arg_parser():
    p = argparse.ArgumentParser(prog="rag_ops.py", description=__doc__,
                                formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="domain", required=True)

    # ------------------------------------------------------------- files
    f = sub.add_parser("files", help="File management (upload/list/get/delete)")
    fa = f.add_subparsers(dest="action", required=True)
    up = fa.add_parser("upload", help="POST /files (multipart: file, purpose)")
    up.add_argument("file", help="Path to the document")
    up.add_argument("--purpose", default="user_data")
    up.set_defaults(func=cmd_files, action="upload")
    fa.add_parser("list", help="GET /files").set_defaults(func=cmd_files, action="list")
    gf = fa.add_parser("get", help="GET /files/{id}")
    gf.add_argument("id"); gf.set_defaults(func=cmd_files, action="get")
    df = fa.add_parser("delete", help="DELETE /files/{id} (destructive)")
    df.add_argument("id"); df.set_defaults(func=cmd_files, action="delete")

    # ------------------------------------------------------------- embeddings
    e = sub.add_parser("embeddings", help="Create embeddings + list embedding models")
    ea = e.add_subparsers(dest="action", required=True)
    cr = ea.add_parser("create", help="POST /embeddings (model, input required)")
    add_data_arg(cr)
    cr.add_argument("--model")
    cr.add_argument("--input", help="One string (use --data for multiple/base64)")
    cr.add_argument("--encoding-format", choices=["float", "base64"])
    cr.add_argument("--dimensions", type=int)
    cr.set_defaults(func=cmd_embeddings, action="create")
    ea.add_parser("models", help="GET /embeddings/models").set_defaults(func=cmd_embeddings, action="models")

    # ------------------------------------------------------------- rerank
    r = sub.add_parser("rerank", help="POST /rerank (model, query, documents)")
    add_data_arg(r)
    r.add_argument("--model")
    r.add_argument("--query")
    r.add_argument("--documents", nargs="*", help="Document strings")
    r.add_argument("--top-n", type=int)
    r.add_argument("--return-documents", type=lambda s: s.lower() in ("1", "true"))
    r.set_defaults(func=cmd_rerank)

    # ------------------------------------------------------------- vector store
    vs = sub.add_parser("vector-store", help="Vector stores, items, files, search")
    va = vs.add_subparsers(dest="action", required=True)

    vc = va.add_parser("create", help="POST /vector_store (name)")
    vc.add_argument("name"); vc.set_defaults(func=cmd_vstore, action="create")
    va.add_parser("list", help="GET /vector_store").set_defaults(func=cmd_vstore, action="list")
    g = va.add_parser("get", help="GET /vector_store/{id}")
    g.add_argument("id"); g.set_defaults(func=cmd_vstore, action="get")
    up = va.add_parser("update", help="PATCH /vector_store/{id} (name)")
    up.add_argument("id"); add_data_arg(up, 'Optional {"name": "..."}')
    up.set_defaults(func=cmd_vstore, action="update")
    dl = va.add_parser("delete", help="DELETE /vector_store/{id} (destructive)")
    dl.add_argument("id"); dl.set_defaults(func=cmd_vstore, action="delete")

    vf = va.add_parser("files", help="Vector-store files: add | list | get | delete")
    vfa = vf.add_subparsers(dest="faction", required=True)
    fad = vfa.add_parser("add", help="POST /vector_store/{id}/files (multipart file)")
    fad.add_argument("id"); fad.add_argument("file")
    fad.set_defaults(func=cmd_vstore_files, faction="add")
    fl = vfa.add_parser("list", help="GET /vector_store/{id}/files")
    fl.add_argument("id"); fl.set_defaults(func=cmd_vstore_files, faction="list")
    fg = vfa.add_parser("get", help="GET /vector_store/{id}/files/{fileid}")
    fg.add_argument("id"); fg.add_argument("fileid"); fg.set_defaults(func=cmd_vstore_files, faction="get")
    fd = vfa.add_parser("delete", help="DELETE /vector_store/{id}/files/{fileid}")
    fd.add_argument("id"); fd.add_argument("fileid"); fd.set_defaults(func=cmd_vstore_files, faction="delete")

    vi = va.add_parser("items", help="Vector-store items: add | list | get | update | delete")
    via = vi.add_subparsers(dest="iaction", required=True)
    iad = via.add_parser("add", help="POST /vector_store/{id}/items (content)")
    iad.add_argument("id"); iad.add_argument("content")
    iad.add_argument("--description"); iad.add_argument("--auto-chunk", action="store_true")
    iad.set_defaults(func=cmd_vstore_items, iaction="add")
    il = via.add_parser("list", help="GET /vector_store/{id}/items")
    il.add_argument("id"); il.set_defaults(func=cmd_vstore_items, iaction="list")
    ig = via.add_parser("get", help="GET /vector_store/{id}/items/{itemid}")
    ig.add_argument("id"); ig.add_argument("itemid"); ig.set_defaults(func=cmd_vstore_items, iaction="get")
    iu = via.add_parser("update", help="PATCH /vector_store/{id}/items/{itemid} (description)")
    iu.add_argument("id"); iu.add_argument("itemid"); iu.add_argument("description")
    iu.set_defaults(func=cmd_vstore_items, iaction="update")
    ide = via.add_parser("delete", help="DELETE /vector_store/{id}/items/{itemid}")
    ide.add_argument("id"); ide.add_argument("itemid"); ide.set_defaults(func=cmd_vstore_items, iaction="delete")

    s = va.add_parser("search", help="POST /vector_store/{id}/search (input)")
    s.add_argument("id"); s.add_argument("input")
    s.set_defaults(func=cmd_vstore, action="search")

    sc = va.add_parser("chat", help="POST /chat/completions/RAG against a collection")
    sc.add_argument("collection"); sc.add_argument("model"); sc.add_argument("prompt")
    sc.add_argument("--stream", action="store_true")
    sc.set_defaults(func=cmd_vstore, action="chat")

    return p


def cmd_files(args):
    if args.action == "upload":
        print_json(request("POST", "/files", multipart_files={"file": args.file},
                           multipart_fields={"purpose": args.purpose}))
    elif args.action == "list":
        print_json(request("GET", "/files"))
    elif args.action == "get":
        print_json(request("GET", f"/files/{args.id}"))
    elif args.action == "delete":
        print_json(request("DELETE", f"/files/{args.id}"))


def cmd_embeddings(args):
    if args.action == "models":
        print_json(request("GET", "/embeddings/models"))
        return
    payload = parse_data(args.data) or {}
    if args.model:
        payload["model"] = args.model
    if args.input:
        payload["input"] = args.input
    if args.encoding_format:
        payload["encoding_format"] = args.encoding_format
    if args.dimensions:
        payload["dimensions"] = args.dimensions
    for req in ("model", "input"):
        if req not in payload:
            raise SystemExit(f"embeddings create requires '{req}'")
    print_json(request("POST", "/embeddings", json_body=payload))


def cmd_rerank(args):
    payload = parse_data(args.data) or {}
    if args.model:
        payload["model"] = args.model
    if args.query:
        payload["query"] = args.query
    if args.documents:
        payload["documents"] = args.documents
    if args.top_n:
        payload["top_n"] = args.top_n
    if args.return_documents is not None:
        payload["return_documents"] = args.return_documents
    for req in ("model", "query", "documents"):
        if req not in payload:
            raise SystemExit(f"rerank requires '{req}'")
    print_json(request("POST", "/rerank", json_body=payload))


def cmd_vstore(args):
    if args.action == "create":
        print_json(request("POST", "/vector_store", json_body={"name": args.name}))
    elif args.action == "list":
        print_json(request("GET", "/vector_store"))
    elif args.action == "get":
        print_json(request("GET", f"/vector_store/{args.id}"))
    elif args.action == "update":
        payload = parse_data(args.data) or {"name": "updated-store"}
        print_json(request("PATCH", f"/vector_store/{args.id}", json_body=payload))
    elif args.action == "delete":
        print_json(request("DELETE", f"/vector_store/{args.id}"))
    elif args.action == "search":
        print_json(request("POST", f"/vector_store/{args.id}/search", json_body={"input": args.input}))
    elif args.action == "chat":
        payload = {"collection": args.collection, "model": args.model,
                   "messages": [{"role": "user", "content": args.prompt}]}
        print_json(request("POST", "/chat/completions/RAG", json_body=payload))


def cmd_vstore_files(args):
    fid = f"/vector_store/{args.id}/files"
    if args.faction == "add":
        print_json(request("POST", fid, multipart_files={"file": args.file}))
    elif args.faction == "list":
        print_json(request("GET", fid))
    elif args.faction == "get":
        print_json(request("GET", f"{fid}/{args.fileid}"))
    elif args.faction == "delete":
        print_json(request("DELETE", f"{fid}/{args.fileid}"))


def cmd_vstore_items(args):
    base = f"/vector_store/{args.id}/items"
    if args.iaction == "add":
        body = {"content": args.content}
        if args.description:
            body["description"] = args.description
        if args.auto_chunk:
            body["auto_chunk"] = True
        print_json(request("POST", base, json_body=body))
    elif args.iaction == "list":
        print_json(request("GET", base))
    elif args.iaction == "get":
        print_json(request("GET", f"{base}/{args.itemid}"))
    elif args.iaction == "update":
        print_json(request("PATCH", f"{base}/{args.itemid}", json_body={"description": args.description}))
    elif args.iaction == "delete":
        print_json(request("DELETE", f"{base}/{args.itemid}"))


def main():
    args = arg_parser().parse_args()
    try:
        args.func(args)
    except VultrApiError as e:
        print(json.dumps({"error": {"status": e.status, "message": str(e), "url": e.url}}, indent=2),
              file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()