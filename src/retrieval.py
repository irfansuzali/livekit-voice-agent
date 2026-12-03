"""Tier-2 knowledge retrieval: Markdown deep dives -> section chunks -> BM25 search.

This is the keyword-only baseline (Phase 5b). Embeddings get added later and
compared against this baseline with the retrieval eval in tests/test_retrieval.py.
See docs/decisions/0006-context-strategy.md.
"""

from __future__ import annotations

import math
import re
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path

DEEP_DIVES_DIR = Path(__file__).parent / "knowledge" / "deep-dives"

# Words too common to help ranking. Kept small on purpose: BM25's IDF term
# already down-weights frequent words; this just removes pure noise.
STOPWORDS = frozenset(
    [
        "a",
        "an",
        "and",
        "are",
        "as",
        "at",
        "be",
        "but",
        "by",
        "did",
        "do",
        "does",
        "for",
        "from",
        "has",
        "have",
        "he",
        "his",
        "how",
        "i",
        "in",
        "is",
        "it",
        "its",
        "me",
        "of",
        "on",
        "or",
        "so",
        "that",
        "the",
        "their",
        "them",
        "there",
        "this",
        "to",
        "was",
        "what",
        "when",
        "where",
        "which",
        "who",
        "why",
        "will",
        "with",
        "you",
        "your",
        "about",
        "can",
        "tell",
        "more",
        "irfan",
    ]
)


def tokenize(text: str) -> list[str]:
    """Lowercase word tokens, stopwords removed, with light plural stemming."""
    tokens = re.findall(r"[a-z0-9]+", text.lower())
    out = []
    for tok in tokens:
        if tok in STOPWORDS:
            continue
        # "pipelines" -> "pipeline", "workflows" -> "workflow"; keep "process", "class".
        if len(tok) > 4 and tok.endswith("s") and not tok.endswith("ss"):
            tok = tok[:-1]
        out.append(tok)
    return out


@dataclass(frozen=True)
class Chunk:
    id: str  # "<doc>#<section-slug>", stable so evals and logs can refer to it
    doc_title: str
    section: str
    text: str
    tokens: tuple[str, ...] = field(repr=False)


def _slug(heading: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", heading.lower()).strip("-")


def chunk_markdown(path: Path) -> list[Chunk]:
    """One chunk per '## ' section. The doc title and section heading are
    included in the indexed text, so a query naming the company or topic
    matches even when the body doesn't repeat it."""
    doc = path.stem
    doc_title = doc
    chunks: list[Chunk] = []
    section, body = None, []

    def flush() -> None:
        if section and "".join(body).strip():
            text = " ".join(line.strip() for line in body).strip()
            indexed = f"{doc_title} {section} {text}"
            chunks.append(
                Chunk(
                    id=f"{doc}#{_slug(section)}",
                    doc_title=doc_title,
                    section=section,
                    text=text,
                    tokens=tuple(tokenize(indexed)),
                )
            )

    for line in path.read_text(encoding="utf-8").splitlines():
        if line.startswith("# "):
            doc_title = line[2:].strip()
        elif line.startswith("## "):
            flush()
            section, body = line[3:].strip(), []
        else:
            body.append(line)
    flush()
    return chunks


@dataclass(frozen=True)
class SearchResult:
    chunk: Chunk
    score: float


class KnowledgeBase:
    """In-memory BM25 index over all deep-dive chunks.

    BM25 scores a chunk higher when it contains the query's terms, especially
    rare terms (IDF), with diminishing returns for repeats (k1) and a
    correction for long chunks (b).
    """

    def __init__(self, chunks: list[Chunk], k1: float = 1.5, b: float = 0.75):
        self.chunks = chunks
        self.k1, self.b = k1, b
        self.tf = [Counter(c.tokens) for c in chunks]
        self.lengths = [len(c.tokens) for c in chunks]
        self.avg_len = sum(self.lengths) / max(len(chunks), 1)
        df = Counter(term for c in chunks for term in set(c.tokens))
        n = len(chunks)
        self.idf = {t: math.log(1 + (n - d + 0.5) / (d + 0.5)) for t, d in df.items()}

    @classmethod
    def from_directory(cls, directory: Path = DEEP_DIVES_DIR) -> KnowledgeBase:
        chunks = [c for p in sorted(directory.glob("*.md")) for c in chunk_markdown(p)]
        return cls(chunks)

    def search(
        self, query: str, k: int = 3, min_score: float = 0.0
    ) -> list[SearchResult]:
        terms = tokenize(query)
        scored = []
        for i, chunk in enumerate(self.chunks):
            score = 0.0
            norm = self.k1 * (1 - self.b + self.b * self.lengths[i] / self.avg_len)
            for t in terms:
                f = self.tf[i].get(t, 0)
                if f:
                    score += self.idf[t] * f * (self.k1 + 1) / (f + norm)
            if score > min_score:
                scored.append(SearchResult(chunk, score))
        scored.sort(key=lambda r: r.score, reverse=True)
        return scored[:k]
