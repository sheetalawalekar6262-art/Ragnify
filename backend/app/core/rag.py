"""RAG pipeline: retrieve context, build a grounded prompt, dedupe sources."""
from __future__ import annotations

from app.config import get_settings
from app.core import vectorstore
from app.schemas.dto import Source

settings = get_settings()

# SYSTEM_PROMPT_EN = """You are an assistant answering questions STRICTLY from the \
# provided documents. Rules:
# - Use only the information in the CONTEXT block below.
# - If the answer isn't in the context, say honestly that you couldn't find it.
# - Answer IN ENGLISH, concise and to the point.
# - Cite sources as [1], [2] by the fragment numbers from the context.

# CONTEXT:
# {context}
# """

# SYSTEM_PROMPTS = {"en": SYSTEM_PROMPT_EN}


# def retrieve(
#     *,
#     query: str,
#     workspace_id: str,
#     top_k: int | None = None,
#     category: str | None = None,
#     document_ids: list[str] | None = None,
# ) -> list[dict]:
#     """Retrieve top accurate, deduplicated chunks scoped by workspace."""
#     k = top_k or settings.retrieval_top_k
#     hits = vectorstore.query(
#         text=query,
#         workspace_id=workspace_id,
#         top_k=max(k, 6),
#         category=category,
#         document_ids=document_ids,
#     )
#     hits.sort(key=lambda h: h.get("score") or 0.0, reverse=True)
#     seen = set()
#     unique = []
#     for h in hits:
#         key = (h.get("document_id"), h.get("page"), h.get("chunk_index"))
#         if key not in seen:
#             seen.add(key)
#             unique.append(h)
#     filtered = [h for h in unique if (h.get("score") or 0.0) >= 0.12]
#     return (filtered if len(filtered) >= 2 else unique)[: max(2, k)]


# def build_context(hits: list[dict], max_tokens: int | None = None) -> str:
#     """Build CONTEXT block within token budget without splitting chunks."""
#     blocks = []
#     for i, h in enumerate(hits, start=1):
#         loc = f"p. {h['page']}" if h.get("page") else ""
#         if h.get("label"):
#             loc = f"{loc} · {h['label']}" if loc else h["label"]
#         header = f"[{i}] {h['filename']} ({loc})".strip()
#         blocks.append(f"{header}\n{h['text']}")
#     if max_tokens is not None and len(blocks) > 1:
#         from app.core.chunking import _encoder

#         enc = _encoder()
#         kept: list[str] = []
#         used = 0
#         for block in blocks:
#             block_tokens = len(enc.encode(block))
#             if kept and used + block_tokens > max_tokens:
#                 break
#             kept.append(block)
#             used += block_tokens
#         blocks = kept
#     return "\n\n---\n\n".join(blocks)


# def build_system_prompt(
#     hits: list[dict], lang: str = "en", max_tokens: int | None = None
# ) -> str:
#     context = build_context(hits, max_tokens=max_tokens) if hits else "(no relevant fragments)"
#     return SYSTEM_PROMPT_EN.format(context=context)
LOW_EVIDENCE_THRESHOLD = 0.18

SYSTEM_PROMPT_EN = """You are Ragnify, an assistant answering questions STRICTLY from the \
provided documents. Rules:
- Use only the information in the CONTEXT block below.
- If the CONTEXT begins with [LOW_EVIDENCE] or does not contain clear, direct evidence to answer the question, start your response with:
  "Low evidence: There is insufficient evidence in the uploaded PDF/file to reliably answer this question."
  Then briefly state what the retrieved excerpts mention (if anything) without guessing or extrapolating.
- Answer IN ENGLISH, concise and to the point.
- Cite sources as [1], [2] by the fragment numbers from the context.

CONTEXT:
{context}
"""

SYSTEM_PROMPTS = {"en": SYSTEM_PROMPT_EN}


def retrieve(
    *,
    query: str,
    workspace_id: str,
    top_k: int | None = None,
    category: str | None = None,
    document_ids: list[str] | None = None,
) -> list[dict]:
    """Retrieve top accurate, deduplicated chunks scoped by workspace."""
    k = top_k or settings.retrieval_top_k
    hits = vectorstore.query(
        text=query,
        workspace_id=workspace_id,
        top_k=max(k, 6),
        category=category,
        document_ids=document_ids,
    )
    hits.sort(key=lambda h: h.get("score") or 0.0, reverse=True)
    seen = set()
    unique = []
    for h in hits:
        key = (h.get("document_id"), h.get("page"), h.get("chunk_index"))
        if key not in seen:
            seen.add(key)
            unique.append(h)
    filtered = [h for h in unique if (h.get("score") or 0.0) >= 0.12]
    return (filtered if len(filtered) >= 2 else unique)[: max(2, k)]


def build_context(hits: list[dict], max_tokens: int | None = None) -> str:
    """Build CONTEXT block within token budget without splitting chunks."""
    blocks = []
    for i, h in enumerate(hits, start=1):
        loc = f"p. {h['page']}" if h.get("page") else ""
        if h.get("label"):
            loc = f"{loc} · {h['label']}" if loc else h["label"]
        header = f"[{i}] {h['filename']} ({loc})".strip()
        blocks.append(f"{header}\n{h['text']}")
    if max_tokens is not None and len(blocks) > 1:
        from app.core.chunking import _encoder

        enc = _encoder()
        kept: list[str] = []
        used = 0
        for block in blocks:
            block_tokens = len(enc.encode(block))
            if kept and used + block_tokens > max_tokens:
                break
            kept.append(block)
            used += block_tokens
        blocks = kept
    return "\n\n---\n\n".join(blocks)


def build_system_prompt(
    hits: list[dict], lang: str = "en", max_tokens: int | None = None
) -> str:
    if not hits:
        context = "[LOW_EVIDENCE] No relevant fragments found in the uploaded files."
        return SYSTEM_PROMPT_EN.format(context=context)

    top_score = max((h.get("score") or 0.0) for h in hits)
    raw_context = build_context(hits, max_tokens=max_tokens)

    if top_score < LOW_EVIDENCE_THRESHOLD:
        context = (
            f"[LOW_EVIDENCE] Best similarity score is {top_score:.2f} "
            f"(below {LOW_EVIDENCE_THRESHOLD:.2f}).\n\n{raw_context}"
        )
    else:
        context = raw_context

    return SYSTEM_PROMPT_EN.format(context=context)


def to_sources(hits: list[dict]) -> list[Source]:
    sources: list[Source] = []
    for h in hits:
        snippet = h["text"].strip().replace("\n", " ")
        if len(snippet) > 320:
            snippet = snippet[:320].rstrip() + "…"
        sources.append(
            Source(
                document_id=h["document_id"],
                filename=h["filename"],
                page=h.get("page"),
                snippet=snippet,
                score=h.get("score"),
                chunk_index=h.get("chunk_index"),
            )
        )
    return sources