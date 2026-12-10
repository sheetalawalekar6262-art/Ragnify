import pathlib
import re

root = pathlib.Path(".")

def patch(rel, fn):
    p = root / rel
    txt = p.read_text(encoding="utf-8").replace("\r\n", "\n")
    bak = p.with_suffix(p.suffix + ".bak")
    if not bak.exists():
        bak.write_text(txt, encoding="utf-8")
    new_txt = fn(txt)
    if new_txt == txt:
        print("Already patched:", rel)
        return
    p.write_text(new_txt, encoding="utf-8")
    print("Patched:", rel)

# 1. Fix Document Delete 500 error (pass ws.workspace_id)
patch(
    "backend/app/api/routes/documents.py",
    lambda s: s.replace(
        "vectorstore.delete_document(doc_id)",
        "vectorstore.delete_document(doc_id, ws.workspace_id)",
    ),
)

# 2. Only return available models in English
def fix_registry(s):
    s = re.sub(
        r'ModelSpec\("mock",\s*"mock",\s*"mock",\s*"Demo \(offline\)",\s*"[^"]*",\s*MockProvider\)',
        'ModelSpec("mock", "mock", "mock", "Demo (offline)", "Deterministic offline demo mode", MockProvider)',
        s,
    )
    s = re.sub(
        r'ModelSpec\("ollama:llama3\.2:3b",\s*"ollama",\s*"llama3\.2:3b",\s*"Llama 3\.2 3B \(local\)",\s*"[^"]*",\s*OllamaProvider\)',
        'ModelSpec("ollama:llama3.2:3b", "ollama", "llama3.2:3b", "Llama 3.2 3B (local)", "Local model via Ollama", OllamaProvider)',
        s,
    )
    return s.replace("    return out\n", '    return [m for m in out if m["available"]]\n')

patch("backend/app/llm/registry.py", fix_registry)

# 3. Minimum/exact 2 high-accuracy sources in config, chat, and rag
patch("backend/app/config.py", lambda s: s.replace("retrieval_top_k: int = 5", "retrieval_top_k: int = 2"))
patch(
    "backend/app/api/routes/chat.py",
    lambda s: s.replace(
        "    if top_k is None:\n        return settings.retrieval_top_k",
        "    if top_k is None:\n        return 2",
    ),
)

def fix_rag(s):
    pattern = re.compile(
        r"    return vectorstore\.query\(\s*"
        r"text=query,\s*"
        r"workspace_id=workspace_id,\s*"
        r"top_k=k,\s*"
        r"category=category,\s*"
        r"document_ids=document_ids,\s*\)"
    )
    replacement = """    hits = vectorstore.query(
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
 filtered = [h for h in unique if (h.get("score") or 0.0) >= 0.25]
 return (filtered if len(filtered) >= 2 else unique)[:max(2, k)]"""
    return pattern.sub(replacement, s)

patch("backend/app/core/rag.py", fix_rag)

# 4. Remove Category dropdown from Filters.tsx
def fix_filters(s):
    s = re.sub(r"  const categoryOptions: DropdownOption\[\] = \[[\s\S]*?\]\n\n", "", s)
    s = re.sub(r"      <Dropdown\s+value=\{category\}[\s\S]*?/>\n", "", s)
    return s

patch("frontend/src/components/Filters.tsx", fix_filters)

# 5. Remove Category input from DocumentsPanel.tsx
def fix_docs_panel(s):
    s = re.sub(r'        <label className="docs-cat-label">[\s\S]*?</datalist>\n\n', "", s)
    return s

patch("frontend/src/components/DocumentsPanel.tsx", fix_docs_panel)

# 6. Force English-only and remove Russian language button in Sidebar & i18n
patch(
    "frontend/src/lib/i18n.tsx",
    lambda s: s.replace("initialPref('lang', LANGS, 'en')", "'en'").replace(
        "setLang(lang === 'ru' ? 'en' : 'ru')", "setLang('en')"
    ),
)

def fix_sidebar(s):
    s = re.sub(
        r'        <button\s+className="theme-toggle"\s+onClick=\{\(\) => \{\s+trackEvent\(AnalyticsEvent\.LANGUAGE_TOGGLE\)[\s\S]*?</button>\n',
        "",
        s,
    )
    return s

patch("frontend/src/components/Sidebar.tsx", fix_sidebar)

# 7. Fix multi-turn conversation history in useChat.ts using a ref
def fix_use_chat(s):
    s = s.replace(
        "import { useCallback, useRef, useState } from 'react'",
        "import { useCallback, useEffect, useRef, useState } from 'react'",
    )
    s = s.replace(
        "  const abortRef = useRef<AbortController | null>(null)\n",
        "  const abortRef = useRef<AbortController | null>(null)\n  const convIdRef = useRef<string | null>(conversationId)\n  useEffect(() => { convIdRef.current = conversationId }, [conversationId])\n",
    )
    s = s.replace("          conversation_id: conversationId,", "          conversation_id: convIdRef.current,")
    s = s.replace(
        "            if (!conversationId) setConversationId(cid)",
        "            if (cid && convIdRef.current !== cid) { convIdRef.current = cid; setConversationId(cid) }",
    )
    return s

patch("frontend/src/hooks/useChat.ts", fix_use_chat)
print("All patches applied successfully!")