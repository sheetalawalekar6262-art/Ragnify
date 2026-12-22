"""Word (.docx) parsing.

Word has no fixed pagination we can read reliably, so we group paragraphs
(and tables) into evenly sized pseudo-pages. This keeps citations meaningful
("раздел 2") while staying deterministic.
"""
from __future__ import annotations

from pathlib import Path

from app.parsers.base import PageSegment, ParseError

_PAGE_CHAR_BUDGET = 1800


def parse(path: Path) -> list[PageSegment]:
    from docx import Document as DocxDocument

    try:
        doc = DocxDocument(str(path))
    except Exception as exc:  # noqa: BLE001
        raise ParseError(f"Failed to read Word document: {exc}") from exc

    blocks: list[str] = [p.text.strip() for p in doc.paragraphs if p.text.strip()]

    for table in doc.tables:
        for row in table.rows:
            cells = [c.text.strip() for c in row.cells if c.text.strip()]
            if cells:
                blocks.append(" | ".join(cells))

    if not blocks:
        raise ParseError("Word document is empty or contains no text.")

    segments: list[PageSegment] = []
    buf: list[str] = []
    size = 0
    page = 1
    for block in blocks:
        buf.append(block)
        size += len(block)
        if size >= _PAGE_CHAR_BUDGET:
            segments.append(PageSegment(page=page, text="\n".join(buf), label=f"section {page}"))
            buf, size, page = [], 0, page + 1
    if buf:
        segments.append(PageSegment(page=page, text="\n".join(buf), label=f"section {page}"))
    return segments
