# """Token-aware chunking that preserves page provenance.

# Each page segment is split into overlapping token windows. Every resulting
# chunk carries the page number/label so citations survive into retrieval.
# """
# from __future__ import annotations

# from dataclasses import dataclass
# from functools import lru_cache

# from app.config import get_settings
# from app.parsers.base import PageSegment

# settings = get_settings()


# @dataclass
# class Chunk:
#     text: str
#     page: int
#     label: str | None
#     index: int  # global chunk index within the document


# @lru_cache
# def _encoder():
#     import tiktoken

#     return tiktoken.get_encoding("cl100k_base")


# def _split_tokens(text: str, size: int, overlap: int) -> list[str]:
#     enc = _encoder()
#     tokens = enc.encode(text)
#     if len(tokens) <= size:
#         return [text]
#     out: list[str] = []
#     step = max(size - overlap, 1)
#     for start in range(0, len(tokens), step):
#         window = tokens[start : start + size]
#         if not window:
#             break
#         out.append(enc.decode(window))
#         if start + size >= len(tokens):
#             break
#     return out


# def chunk_segments(segments: list[PageSegment]) -> list[Chunk]:
#     chunks: list[Chunk] = []
#     idx = 0
#     for seg in segments:
#         for piece in _split_tokens(seg.text, settings.chunk_size, settings.chunk_overlap):
#             piece = piece.strip()
#             if not piece:
#                 continue
#             chunks.append(Chunk(text=piece, page=seg.page, label=seg.label, index=idx))
#             idx += 1
#     return chunks
"""Semantic (meaning-based) chunking using local FastEmbed ONNX embeddings.

Splits document segments into sentences across page boundaries, embeds them
locally with FastEmbed, and groups consecutive sentences until a topic shift
(cosine similarity drop) or the max token budget is reached.
"""
from __future__ import annotations

import os

os.environ.setdefault("HF_HUB_OFFLINE", "1")
os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")

import re
from dataclasses import dataclass
from functools import lru_cache

import numpy as np
from fastembed import TextEmbedding

from app.config import get_settings
from app.parsers.base import PageSegment

settings = get_settings()

_SENTENCE_SPLIT_RE = re.compile(r'(?<=[.!?।])\s+(?=[A-Z0-9\u0900-\u097F"“(])')


@dataclass
class Chunk:
    text: str
    page: int
    label: str | None
    index: int  # global chunk index within the document


@lru_cache
def _encoder():
    import tiktoken

    return tiktoken.get_encoding("cl100k_base")


@lru_cache
def _semantic_model() -> TextEmbedding:
    return TextEmbedding(model_name=settings.local_embedding_model)


def _split_sentences(text: str) -> list[str]:
    sentences: list[str] = []
    for para in text.split("\n\n"):
        para = re.sub(r"\s+", " ", para).strip()
        if not para:
            continue
        for sent in _SENTENCE_SPLIT_RE.split(para):
            sent = sent.strip()
            if sent:
                sentences.append(sent)
    return sentences


def chunk_segments(
    segments: list[PageSegment],
    similarity_threshold: float = 0.55,
    percentile_breakpoint: float = 20.0,
    min_tokens: int = 100,
) -> list[Chunk]:
    """Group consecutive sentences by semantic similarity while keeping page citations."""
    enc = _encoder()
    max_tokens = settings.chunk_size

    tagged: list[tuple[str, int, str | None, int]] = []
    for seg in segments:
        for sent in _split_sentences(seg.text):
            tok_len = len(enc.encode(sent))
            tagged.append((sent, seg.page, seg.label, tok_len))

    if not tagged:
        return []
    if len(tagged) == 1:
        sent, page, label, _ = tagged[0]
        return [Chunk(text=sent, page=page, label=label, index=0)]

    model = _semantic_model()
    sentences = [item[0] for item in tagged]

    raw_vecs = np.vstack(list(model.embed(sentences, batch_size=32)))
    norms = np.linalg.norm(raw_vecs, axis=1, keepdims=True)
    embeddings = raw_vecs / np.clip(norms, 1e-12, None)

    similarities = np.sum(embeddings[:-1] * embeddings[1:], axis=1)
    dynamic_cutoff = float(np.percentile(similarities, percentile_breakpoint))
    cutoff = (
        min(similarity_threshold, dynamic_cutoff)
        if len(similarities) >= 4
        else similarity_threshold
    )

    chunks: list[Chunk] = []
    cur_sents: list[str] = [tagged[0][0]]
    cur_page: int = tagged[0][1]
    cur_label: str | None = tagged[0][2]
    cur_tokens: int = tagged[0][3]
    idx = 0

    for i in range(1, len(tagged)):
        sent, page, label, tok_len = tagged[i]
        sim = float(similarities[i - 1])

        topic_shifted = sim < cutoff and cur_tokens >= min_tokens
        exceeds_limit = (cur_tokens + tok_len) > max_tokens and cur_sents

        if (page != cur_page) or topic_shifted or exceeds_limit:
            chunks.append(
                Chunk(
                    text=" ".join(cur_sents),
                    page=cur_page,
                    label=cur_label,
                    index=idx,
                )
            )
            idx += 1
            cur_sents = [sent]
            cur_page = page
            cur_label = label
            cur_tokens = tok_len
        else:
            cur_sents.append(sent)
            cur_tokens += tok_len

    if cur_sents:
        chunks.append(
            Chunk(
                text=" ".join(cur_sents),
                page=cur_page,
                label=cur_label,
                index=idx,
            )
        )

    return chunks