"""Pola H — BM25 keyword retrieval tanpa embedding (pengganti F02)."""
from __future__ import annotations

import re, math
from collections import Counter

def tokenize(t: str):
    return [w for w in re.findall(r"\w+", t.lower()) if len(w) > 2]

def bm25_score(query, chunk, avg_len, idf):
    if not chunk:
        return 0.0
    tf = Counter(chunk)
    dl = len(chunk)
    k1, b = 1.2, 0.75
    score = 0.0
    for term in query:
        f = tf.get(term, 0)
        if not f:
            continue
        score += idf.get(term, 0.0) * f * (k1 + 1) / (f + k1 * (1 - b + b * dl / avg_len))
    return score

def search(corpus, query, top_k=5):
    if not corpus:
        return [], False
    q = tokenize(query)
    chunks = [tokenize(c) for c in corpus]
    docs = list(corpus)
    avg = (sum(len(c) for c in chunks) / len(chunks)) if chunks else 1.0
    df = Counter()
    for c in chunks:
        for term in set(c):
            df[term] += 1
    idf = {t: math.log(1 + (len(corpus) - df[t] + 0.5) / (df[t] + 0.5)) for t in df}
    scored = [(docs[i], bm25_score(q, chunks[i], avg, idf)) for i in range(len(corpus))]
    scored.sort(key=lambda x: -x[1])
    top = [(c, s) for c, s in scored if s > 0][:top_k]
    return top, bool(top)
