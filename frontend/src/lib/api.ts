import type {
  Conversation,
  ConversationDetail,
  DocumentItem,
  ModelInfo,
  SearchResponse,
} from './types'

const BASE = '/api'
const TOKEN_KEY = 'ragnify_token'

export interface AuthUser {
  id: string
  name: string
  email: string
  workspace_id: string
}

export interface AuthResponse {
  access_token: string
  token_type: string
  user: AuthUser
}

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (token: string) => localStorage.setItem(TOKEN_KEY, token)
export const clearToken = () => localStorage.removeItem(TOKEN_KEY)

function authHeaders(extra?: Record<string, string>): HeadersInit {
  const token = getToken()
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  }
}

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = res.statusText
    try {
      const body = await res.json()
      detail = body.detail ?? detail
    } catch {
      /* ignore */
    }
    throw new Error(detail)
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T)
}

export const api = {
  // ---- Auth ----
  register: (name: string, email: string, password: string) =>
    fetch(`${BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    }).then(json<AuthResponse>),
  login: (email: string, password: string) =>
    fetch(`${BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    }).then(json<AuthResponse>),
  me: () => fetch(`${BASE}/auth/me`, { headers: authHeaders() }).then(json<AuthUser>),

  // ---- Models ----
  listModels: () => fetch(`${BASE}/models`, { headers: authHeaders() }).then(json<ModelInfo[]>),

  // ---- Documents ----
  listDocuments: (category?: string) => {
    const q = category && category !== 'All' ? `?category=${encodeURIComponent(category)}` : ''
    return fetch(`${BASE}/documents${q}`, { headers: authHeaders() }).then(json<DocumentItem[]>)
  },
  listCategories: () =>
    fetch(`${BASE}/documents/categories`, { headers: authHeaders() }).then(json<string[]>),
  uploadDocument: (file: File, category: string) => {
    const fd = new FormData()
    fd.append('file', file)
    fd.append('category', category)
    return fetch(`${BASE}/documents`, {
      method: 'POST',
      headers: authHeaders(),
      body: fd,
    }).then(json<DocumentItem>)
  },
  deleteDocument: (id: string) =>
    fetch(`${BASE}/documents/${id}`, { method: 'DELETE', headers: authHeaders() }).then(json<void>),
  loadDemoDocuments: () =>
    fetch(`${BASE}/documents/demo`, { method: 'POST', headers: authHeaders() }).then(
      json<DocumentItem[]>,
    ),
  documentFileUrl: (id: string) => `${BASE}/documents/${id}/file`,

  // ---- Vector search ----
  search: (q: string, opts?: { category?: string; top_k?: number }) => {
    const p = new URLSearchParams({ q })
    if (opts?.category && opts.category !== 'All') p.set('category', opts.category)
    if (opts?.top_k) p.set('top_k', String(opts.top_k))
    return fetch(`${BASE}/search?${p}`, { headers: authHeaders() }).then(json<SearchResponse>)
  },

  // ---- Conversations ----
  listConversations: () =>
    fetch(`${BASE}/conversations`, { headers: authHeaders() }).then(json<Conversation[]>),
  getConversation: (id: string) =>
    fetch(`${BASE}/conversations/${id}`, { headers: authHeaders() }).then(json<ConversationDetail>),
  messageFeedback: (messageId: string, value: 'up' | 'down' | null) =>
    fetch(`${BASE}/messages/${messageId}/feedback`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ value }),
    }).then(json<{ id: string; feedback: string | null }>),
  renameConversation: (id: string, title: string) =>
    fetch(`${BASE}/conversations/${id}`, {
      method: 'PATCH',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ title }),
    }).then(json<Conversation>),
  deleteConversation: (id: string) =>
    fetch(`${BASE}/conversations/${id}`, { method: 'DELETE', headers: authHeaders() }).then(
      json<void>,
    ),
}
