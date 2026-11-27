#!/usr/bin/env python3
"""Vultr Inference — core CLI: chat, messages, responses, systemone, models, usage, health, webhooks.

Usage: vultr_cli.py <subcommand> ...   (see subcommand --help)
Reads the API key from VULTR_INFERENCE_API_KEY or KEY (env or .env). Never prints it.
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from vultr_api import (  # noqa: E402
    VultrApiError,
    add_data_arg,
    api_key,
    parse_data,
    print_json,
    request,
    stream_lines,
    verify_webhook,
)


def _chat(payload: dict, stream: bool) -> None:
    endpoint = "/chat/completions"
    if payload.get("collection"):
        endpoint = "/chat/completions/RAG"
    if stream:
        for line in stream_lines(endpoint, payload):
            print(line, flush=True)
        return
    print_json(request("POST", endpoint, json_body=payload))


# ---------------------------------------------------------------- subcommands
def cmd_health(_):
    print_json(request("GET", "/health"))


def cmd_usage(_):
    print_json(request("GET", "/usage"))


def cmd_chat(args):
    payload = parse_data(args.data) or {}
    if args.model or args.message:
        if args.message and not isinstance(payload.get("messages"), list):
            payload["messages"] = [{"role": "user", "content": args.message}]
        if args.model:
            payload["model"] = args.model
    if not payload.get("messages"):
        raise SystemExit("chat needs --messages via --data, or --model + --message")
    _chat(payload, args.stream)


def cmd_chat_rag(args):
    payload = parse_data(args.data) or {}
    if args.model:
        payload["model"] = args.model
    if args.collection:
        payload["collection"] = args.collection
    if args.message and not isinstance(payload.get("messages"), list):
        payload["messages"] = [{"role": "user", "content": args.message}]
    for req in ("collection", "model", "messages"):
        if req not in payload:
            raise SystemExit(f"chat RAG requires '{req}'")
    _chat(payload, args.stream)


def cmd_messages(args):
    payload = parse_data(args.data) or {}
    if args.model:
        payload["model"] = args.model
    if args.max_tokens:
        payload["max_tokens"] = args.max_tokens
    if args.message and not isinstance(payload.get("messages"), list):
        payload["messages"] = [{"role": "user", "content": args.message}]
    for req in ("model", "max_tokens", "messages"):
        if req not in payload:
            raise SystemExit(f"messages requires '{req}'")
    headers = {"anthropic-version": "2023-06-01"}
    if args.stream:
        for line in stream_lines("/messages", payload, headers={"anthropic-version": "2023-06-01"}):
            print(line, flush=True)
        return
    print_json(request("POST", "/messages", json_body=payload, headers=headers))


def cmd_responses(args):
    if args.action == "create":
        payload = parse_data(args.data) or {}
        if "input" not in payload:
            raise SystemExit("responses create requires 'input' in --data")
        if args.stream:
            for line in stream_lines("/responses", payload):
                print(line, flush=True)
            return
        print_json(request("POST", "/responses", json_body=payload))
    elif args.action == "get":
        print_json(request("GET", f"/responses/{args.id}"))
    elif args.action == "delete":
        print_json(request("DELETE", f"/responses/{args.id}"))
    else:
        raise SystemExit(f"unknown responses action: {args.action}")


def cmd_systemone(args):
    payload = parse_data(args.data)
    if payload is None:
        raise SystemExit("systemone requires --data JSON (model, state, questions)")
    headers = {}
    if args.danger_zone_images:
        headers["TypeSafe-Danger-Zone-Images"] = "true"
    files = {}
    if args.assets:
        for pair in args.assets:
            if "=" not in pair:
                raise SystemExit(f"--assets expects REF=PATH, got: {pair}")
            ref, _, path = pair.partition("=")
            files[ref] = path
        headers["TypeSafe-Danger-Zone-Images"] = "true"
        print_json(request(
            "POST", "/systemone",
            multipart_fields={"request": json.dumps(payload)},
            multipart_files=files,
            headers=headers,
        ))
        return
    print_json(request("POST", "/systemone", json_body=payload, headers=headers))


def cmd_models(args):
    if args.action == "list":
        params = {k: getattr(args, k) for k in ("format", "limit", "offset") if getattr(args, k) is not None}
        print_json(request("GET", "/models", params=params))
    elif args.action == "count":
        print_json(request("GET", "/models/count"))
    elif args.action == "all":
        print_json(request("GET", "/models/all"))
    elif args.action == "get":
        print_json(request("GET", f"/models/{args.id}"))
    elif args.action == "slug":
        print_json(request("GET", f"/model/{args.author}/{args.slug}"))
    else:
        raise SystemExit("unknown models action")


def cmd_webhooks(args):
    if args.action == "secret":
        print_json(request("GET", "/webhooks/secret"))
    elif args.action == "rotate":
        print_json(request("POST", "/webhooks/secret/rotate"))
    elif args.action == "verify":
        body = Path(args.body).read_bytes() if args.body else sys.stdin.buffer.read()
        secret = args.secret or os.environ.get("VULTR_WEBHOOK_SECRET")
        if not secret:
            raise SystemExit("verify needs --secret or VULTR_WEBHOOK_SECRET")
        ok = verify_webhook(body, args.header, secret, tolerance=args.tolerance)
        print_json({"valid": ok, "signature": args.header, "bytes": len(body)})
        sys.exit(0 if ok else 1)
    else:
        raise SystemExit("unknown webhooks action")


# ---------------------------------------------------------------- argparse
def build_parser():
    p = argparse_p()
    sub = p.add_subparsers(dest="command", required=True)

    sub.add_parser("health", help="GET /v1/health — cluster status").set_defaults(func=cmd_health)
    sub.add_parser("usage", help="GET /v1/usage — current & previous month usage").set_defaults(func=cmd_usage)

    c = sub.add_parser("chat", help="POST /chat/completions (OpenAI-compatible)")
    add_data_arg(c, "Payload JSON. If omitted, --model + --message build one user turn.")
    c.add_argument("--model")
    c.add_argument("--message")
    c.add_argument("--stream", action="store_true")
    c.set_defaults(func=cmd_chat)

    c = sub.add_parser("chat-rag", help="POST /chat/completions/RAG")
    add_data_arg(c, "Payload JSON (collection, model, messages).")
    c.add_argument("--model")
    c.add_argument("--collection")
    c.add_argument("--message")
    c.add_argument("--stream", action="store_true")
    c.set_defaults(func=cmd_chat_rag)

    c = sub.add_parser("messages", help="POST /messages (Anthropic-compatible)")
    add_data_arg(c)
    c.add_argument("--model")
    c.add_argument("--max-tokens", type=int)
    c.add_argument("--message")
    c.add_argument("--stream", action="store_true")
    c.set_defaults(func=cmd_messages)

    c = sub.add_parser("responses", help="Responses API: create | get <id> | delete <id>")
    a = c.add_subparsers(dest="action", required=True)
    r = a.add_parser("create", help="POST /responses — requires input in --data")
    add_data_arg(r)
    r.add_argument("--stream", action="store_true")
    r.set_defaults(func=cmd_responses)
    g = a.add_parser("get", help="GET /responses/{id}")
    g.add_argument("id")
    g.set_defaults(func=cmd_responses)
    d = a.add_parser("delete", help="DELETE /responses/{id}")
    d.add_argument("id")
    d.set_defaults(func=cmd_responses)

    c = sub.add_parser("systemone", help="POST /systemone — typed decision routing")
    add_data_arg(c, 'Required: {"model","state","questions"}.')
    c.add_argument("--danger-zone-images", action="store_true", help="Send TypeSafe-Danger-Zone-Images header")
    c.add_argument("--assets", nargs="*", metavar="REF=PATH", help="Image assets for multipart submission")
    c.set_defaults(func=cmd_systemone)

    c = sub.add_parser("models", help="list | count | all | get <id> | slug <author> <slug>")
    ma = c.add_subparsers(dest="action", required=True)
    m = ma.add_parser("list"); m.set_defaults(func=cmd_models)
    m.add_argument("--format", choices=["openrouter", "typesafe", "anthropic"])
    m.add_argument("--limit", type=int)
    m.add_argument("--offset", type=int)
    ma.add_parser("count").set_defaults(func=cmd_models, action="count")
    ma.add_parser("all").set_defaults(func=cmd_models, action="all")
    g = ma.add_parser("get"); g.add_argument("id"); g.set_defaults(func=cmd_models, action="get")
    s = ma.add_parser("slug"); s.add_argument("author"); s.add_argument("slug"); s.set_defaults(func=cmd_models, action="slug")

    c = sub.add_parser("webhooks", help="secret | rotate | verify")
    wa = c.add_subparsers(dest="action", required=True)
    wa.add_parser("secret").set_defaults(func=cmd_webhooks, action="secret")
    wa.add_parser("rotate").set_defaults(func=cmd_webhooks, action="rotate")
    v = wa.add_parser("verify", help="Verify X-Vultr-Signature over raw body")
    v.add_argument("--header", required=True, help="X-Vultr-Signature header value")
    v.add_argument("--body", help="Path to raw request body file (else read stdin)")
    v.add_argument("--secret", help="Whsec secret (else VULTR_WEBHOOK_SECRET env)")
    v.add_argument("--tolerance", type=int, default=300)
    v.set_defaults(func=cmd_webhooks, action="verify")
    return p


def argparse_p():
    import argparse
    return argparse.ArgumentParser(
        prog="vultr_cli.py",
        description=__doc__,
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )


def main():
    args = build_parser().parse_args()
    try:
        args.func(args)
    except VultrApiError as e:
        print(json.dumps({"error": {"status": e.status, "message": str(e), "url": e.url}}, indent=2),
              file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()