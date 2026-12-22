"""FastAPI dependencies: trusted workspace identity."""
from __future__ import annotations

from dataclasses import dataclass

from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.db.session import get_db

_bearer_optional = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class WorkspaceContext:
    workspace_id: str
    request_id: str | None = None


def _header(request: Request, name: str) -> str | None:
    value = request.headers.get(name)
    return value.strip() if value and value.strip() else None


def get_workspace(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_optional),
    db: Session = Depends(get_db),
) -> WorkspaceContext:
    from app.config import get_settings, validate_workspace_id

    # If the user is logged in with a Bearer token, isolate everything to their account
    if credentials is not None and credentials.credentials:
        user = get_current_user(token=credentials.credentials, db=db)
        return WorkspaceContext(workspace_id=user.workspace_id)

    settings = get_settings()
    if settings.workspace_auth_mode == "demo":
        ws = _header(request, "X-Workspace")
        if not ws:
            return WorkspaceContext(workspace_id="default")
        try:
            validate_workspace_id(ws)
        except ValueError:
            raise HTTPException(status_code=422, detail="Invalid X-Workspace header")
        return WorkspaceContext(workspace_id=ws)

    token = _header(request, "X-Workspace-Key")
    if not token:
        raise HTTPException(status_code=401, detail="Invalid workspace key")
    workspace_id = settings.workspace_tokens_map.get(token)
    if workspace_id is None:
        raise HTTPException(status_code=401, detail="Invalid workspace key")
    return WorkspaceContext(workspace_id=workspace_id)


def get_scoped(db, model, obj_id: str, workspace_id: str):
    obj = db.get(model, obj_id)
    if obj is None or getattr(obj, "workspace_id", None) != workspace_id:
        return None
    return obj
