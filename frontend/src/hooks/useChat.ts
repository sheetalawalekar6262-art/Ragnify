import { useCallback, useEffect, useRef, useState } from 'react'
import { AnalyticsEvent, trackEvent } from '../lib/analytics'
import { streamChat } from '../lib/stream'
import type { AgentStep, ChatMessage, ChatMode, Source } from '../lib/types'

let tmpId = 0
const nextId = () => `tmp-${++tmpId}`

interface SendOptions {
  model: string
  category?: string | null
  documentIds?: string[] | null
  lang?: string
  mode?: ChatMode
}

interface UseChatArgs {
  conversationId: string | null
  setConversationId: (id: string) => void
  onFinished?: () => void
  onError?: (msg: string) => void
  onTitle?: (conversationId: string, title: string) => void
}

export function useChat({
  conversationId,
  setConversationId,
  onFinished,
  onError,
  onTitle,
}: UseChatArgs) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [isStreaming, setStreaming] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const convIdRef = useRef<string | null>(conversationId)

  useEffect(() => {
    convIdRef.current = conversationId
  }, [conversationId])

  const reset = useCallback((initial: ChatMessage[] = []) => {
    abortRef.current?.abort()
    abortRef.current = null
    setStreaming(false)
    setMessages(initial)
  }, [])

  const stop = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    setStreaming(false)
    setMessages((prev) =>
      prev.map((m) => (m.streaming ? { ...m, streaming: false } : m)),
    )
  }, [])

  const send = useCallback(
    (text: string, opts: SendOptions) => {
      if (!text.trim() || isStreaming) return

      const mode = opts.mode ?? 'rag'
      const userMsg: ChatMessage = { id: nextId(), role: 'user', content: text }
      const aiId = nextId()
      const aiMsg: ChatMessage = {
        id: aiId,
        role: 'assistant',
        content: '',
        sources: [],
        agent_steps: mode === 'agent' ? [] : undefined,
        streaming: true,
      }
      setMessages((prev) => [...prev, userMsg, aiMsg])
      setStreaming(true)

      const patchAi = (patch: Partial<ChatMessage>) =>
        setMessages((prev) => prev.map((m) => (m.id === aiId ? { ...m, ...patch } : m)))

      let agentStepCount = 0

      abortRef.current = streamChat(
        {
          message: text,
          conversation_id: convIdRef.current,
          model: opts.model,
          category: opts.category,
          document_ids: opts.documentIds,
          lang: opts.lang,
          mode,
        },
        {
          onAgentStep: (step: AgentStep) => {
            agentStepCount += 1
            setMessages((prev) =>
              prev.map((m) =>
                m.id === aiId
                  ? { ...m, agent_steps: [...(m.agent_steps ?? []), step] }
                  : m,
              ),
            )
          },
          onSources: (cid: string, sources: Source[]) => {
            if (cid && convIdRef.current !== cid) {
              convIdRef.current = cid
              setConversationId(cid)
            }
            patchAi({ sources })
          },
          onToken: (delta) =>
            setMessages((prev) =>
              prev.map((m) => (m.id === aiId ? { ...m, content: m.content + delta } : m)),
            ),
          onDone: (messageId, cid) => {
            if (cid && convIdRef.current !== cid) {
              convIdRef.current = cid
              setConversationId(cid)
            }
            if (mode === 'agent') {
              trackEvent(AnalyticsEvent.AGENT_RUN_DONE, {
                steps: agentStepCount,
                model: opts.model,
              })
            }
            patchAi({ serverId: messageId, streaming: false })
            setStreaming(false)
            abortRef.current = null
            onFinished?.()
          },
          onTitle: (cid, title) => {
            if (cid && convIdRef.current !== cid) {
              convIdRef.current = cid
              setConversationId(cid)
            }
            onTitle?.(cid, title)
          },
          onFollowups: (questions) => {
            patchAi({ followups: questions })
          },
          onError: (msg) => {
            trackEvent(AnalyticsEvent.CHAT_ERROR, {
              mode,
              model: opts.model,
              message: msg.slice(0, 120),
              ...(mode === 'agent' ? { steps: agentStepCount } : {}),
            })
            onError?.(msg)
            patchAi({
              content: (aiMsg.content || '') + `\n\n⚠️ ${msg}`,
              streaming: false,
            })
            setStreaming(false)
            abortRef.current = null
          },
        },
      )
    },
    [isStreaming, setConversationId, onFinished, onError, onTitle],
  )

  const truncateAt = useCallback((messageId: string) => {
    abortRef.current?.abort()
    abortRef.current = null
    setStreaming(false)
    setMessages((prev) => {
      const idx = prev.findIndex((m) => m.id === messageId)
      return idx === -1 ? prev : prev.slice(0, idx)
    })
  }, [])

  const setFeedback = useCallback((targetId: string, value: 'up' | 'down' | null) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === targetId || m.serverId === targetId ? { ...m, feedback: value } : m,
      ),
    )
  }, [])

  return { messages, isStreaming, send, stop, reset, truncateAt, setFeedback }
}