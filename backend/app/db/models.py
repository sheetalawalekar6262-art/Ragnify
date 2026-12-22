"""Relational models: documents, conversations, messages.

The vector data lives in Chroma; SQLite stores metadata, chat history and
the source citations attached to each assistant message.
"""
from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import JSON, DateTime, ForeignKey, Integer, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


def _uuid() -> str:
    return uuid.uuid4().hex


def _now() -> datetime:
    return datetime.now(timezone.utc)


class Document(Base):
    __tablename__ = "documents"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    filename: Mapped[str] = mapped_column(String(512))
    content_type: Mapped[str] = mapped_column(String(128))
    category: Mapped[str] = mapped_column(String(128), default="General", index=True)
    size_bytes: Mapped[int] = mapped_column(Integer, default=0)
    page_count: Mapped[int] = mapped_column(Integer, default=0)
    chunk_count: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(String(32), default="processing")  # processing|ready|error
    error: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Ð¯Ð·Ñ‹Ðº ÑÐ¾Ð´ÐµÑ€Ð¶Ð¸Ð¼Ð¾Ð³Ð¾ ("ru" | "en"), Ð¾Ð¿Ñ€ÐµÐ´ÐµÐ»ÑÐµÑ‚ÑÑ Ð¿Ñ€Ð¸ Ð¸Ð½Ð´ÐµÐºÑÐ°Ñ†Ð¸Ð¸; None = Ð½ÐµÐ¸Ð·Ð²ÐµÑÑ‚ÐµÐ½.
    lang: Mapped[str | None] = mapped_column(String(8), nullable=True)
    # ÐšÐ»ÑŽÑ‡ Ð¿Ð°Ñ€Ñ‹ RU/EN-Ð´Ð²Ð¾Ð¹Ð½Ð¸ÐºÐ¾Ð² Ð´ÐµÐ¼Ð¾-Ð¿Ð°ÐºÐ°: ÑƒÐ´Ð°Ð»ÐµÐ½Ð¸Ðµ Ð¾Ð´Ð½Ð¾Ð³Ð¾ ÑÐ½Ð¾ÑÐ¸Ñ‚ Ð¸ Ð¿ÐµÑ€ÐµÐ²Ð¾Ð´.
    pair_key: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    # Ð’Ð»Ð°Ð´ÐµÐ»ÐµÑ† Ð´Ð¾ÐºÑƒÐ¼ÐµÐ½Ñ‚Ð° (Stage 4B, migrate phase 1 Ð¿Ñ€Ð¸Ð¼ÐµÐ½ÐµÐ½Ð°: NOT NULL +
    # DEFAULT 'default' Ð² Ð‘Ð”). default â€” Ð´Ð»Ñ ORM-Ð²ÑÑ‚Ð°Ð²Ð¾Ðº Ð±ÐµÐ· ÑÐ²Ð½Ð¾Ð³Ð¾ Ð·Ð½Ð°Ñ‡ÐµÐ½Ð¸Ñ;
    # server_default â€” Ð´Ð»Ñ Ð¿Ñ€ÑÐ¼Ñ‹Ñ… SQL INSERT Ð¸ Ð´Ð»Ñ Ð¿ÑƒÑ‚ÐµÐ¹, ÐºÐ¾Ñ‚Ð¾Ñ€Ñ‹Ðµ Ð¿Ð¾ÐºÐ° Ð½Ðµ
    # Ð¿ÐµÑ€ÐµÐ´Ð°ÑŽÑ‚ ws ÑÐ²Ð½Ð¾ (Ð´Ð¾ Step 3 API isolation). ÐžÐ½ ÐÐ• Ð¿Ð¾Ð´Ð¼ÐµÐ½ÑÐµÑ‚ Ð¸Ð·Ð¾Ð»ÑÑ†Ð¸ÑŽ:
    # Ñ Step 3 Ð²ÑÐµ INSERT-Ð¿ÑƒÑ‚Ð¸ Ð¿ÐµÑ€ÐµÐ´Ð°ÑŽÑ‚ workspace_id ÑÐ²Ð½Ð¾.
    workspace_id: Mapped[str] = mapped_column(
        String(64), nullable=False, index=True,
        default="default", server_default=text("'default'"),
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_now)


class Conversation(Base):
    __tablename__ = "conversations"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    title: Mapped[str] = mapped_column(String(512), default="New chat")
    model: Mapped[str | None] = mapped_column(String(128), nullable=True)
    # Ð’Ð»Ð°Ð´ÐµÐ»ÐµÑ† Ð´Ð¸Ð°Ð»Ð¾Ð³Ð° (Stage 4B, migrate phase 1 Ð¿Ñ€Ð¸Ð¼ÐµÐ½ÐµÐ½Ð° â€” ÑÐ¼. Document).
    # Message Ð½Ð°ÑÐ»ÐµÐ´ÑƒÐµÑ‚ workspace Ñ‡ÐµÑ€ÐµÐ· ÑÑ‚Ñƒ ÑÐ²ÑÐ·ÑŒ â€” Ð´ÑƒÐ±Ð»Ð¸Ñ€ÑƒÑŽÑ‰ÐµÐµ Ð¿Ð¾Ð»Ðµ Ð² Message
    # Ð½Ðµ Ð´Ð¾Ð±Ð°Ð²Ð»ÑÐµÑ‚ÑÑ.
    workspace_id: Mapped[str] = mapped_column(
        String(64), nullable=False, index=True,
        default="default", server_default=text("'default'"),
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=_now, onupdate=_now)

    messages: Mapped[list["Message"]] = relationship(
        back_populates="conversation",
        cascade="all, delete-orphan",
        order_by="Message.created_at",
    )


class Message(Base):
    __tablename__ = "messages"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    conversation_id: Mapped[str] = mapped_column(
        ForeignKey("conversations.id", ondelete="CASCADE"), index=True
    )
    role: Mapped[str] = mapped_column(String(16))  # user | assistant
    content: Mapped[str] = mapped_column(Text)
    # Cited sources for assistant messages: list of {document_id, filename, page, snippet, score}
    sources: Mapped[list | None] = mapped_column(JSON, nullable=True)
    # Agent tool timeline (mode=agent): list of {index, type, name, args, ok, detail}
    agent_steps: Mapped[list | None] = mapped_column(JSON, nullable=True)
    # ÐžÑ†ÐµÐ½ÐºÐ° Ð¿Ð¾Ð»ÑŒÐ·Ð¾Ð²Ð°Ñ‚ÐµÐ»Ñ: "up" | "down" | None
    feedback: Mapped[str | None] = mapped_column(String(8), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_now)

    conversation: Mapped["Conversation"] = relationship(back_populates="messages")
class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    name: Mapped[str] = mapped_column(String(128))
    email: Mapped[str] = mapped_column(String(256), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(256))
    workspace_id: Mapped[str] = mapped_column(
        String(64), nullable=False, index=True,
        default="default", server_default=text("'default'"),
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_now)
