import { useCallback, useEffect, useRef, useState } from 'react'
import { Composer } from './Composer'
import { MessageBubble } from './MessageBubble'
import { IconBot, IconLayers, IconSpark } from '../lib/icons'
import { AnalyticsEvent, trackEvent } from '../lib/analytics'
import { buildDocumentSuggestions } from '../lib/suggestions'
import { useI18n } from '../lib/i18n'
import type { ChatMessage, ChatMode, DocumentItem, Source } from '../lib/types'

interface Props {
  messages: ChatMessage[]
  isStreaming: boolean
  onSend: (text: string) => void
  onStop: () => void
  documents: DocumentItem[]
  onOpenSource: (source: Source) => void
  onFeedback: (messageId: string, value: 'up' | 'down' | null) => void
  onFollowup: (question: string) => void
  onEditMessage?: (messageId: string, newText: string) => void
  mode: ChatMode
}

export function ChatView({
  messages,
  isStreaming,
  onSend,
  onStop,
  documents,
  onOpenSource,
  onFeedback,
  onFollowup,
  onEditMessage,
  mode,
}: Props) {
  const { t, lang } = useI18n()
  const isAgent = mode === 'agent'
  const staticFallback = isAgent
    ? [t('agentSuggestion1'), t('agentSuggestion2'), t('agentSuggestion3')]
    : [t('suggestion1'), t('suggestion2'), t('suggestion3')]
  const suggestions = buildDocumentSuggestions(documents, lang)
  const visibleSuggestions = suggestions.length ? suggestions : staticFallback
  const hasDocuments = documents.some((d) => d.status === 'ready')

  const scrollRef = useRef<HTMLDivElement>(null)
  const userScrolledUpRef = useRef(false)
  const lastScrollTopRef = useRef(0)
  const [showJumpDown, setShowJumpDown] = useState(false)

  const handleScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const currentTop = el.scrollTop
    const distanceFromBottom = el.scrollHeight - currentTop - el.clientHeight

    // If user moved upward at all, immediately unlock auto-scroll
    if (currentTop < lastScrollTopRef.current - 4) {
      userScrolledUpRef.current = true
    } else if (distanceFromBottom < 40) {
      userScrolledUpRef.current = false
    }

    lastScrollTopRef.current = currentTop
    setShowJumpDown(distanceFromBottom > 100 && messages.length > 0)
  }, [messages.length])

  // Immediately unlock auto-scroll on upward mouse-wheel or touch drag
  const handleWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    if (e.deltaY < 0) {
      userScrolledUpRef.current = true
      setShowJumpDown(true)
    }
  }, [])

  // Reset lock only when a new message turn is added
  const messageCount = messages.length
  useEffect(() => {
    userScrolledUpRef.current = false
    setShowJumpDown(false)
    const el = scrollRef.current
    if (el) {
      el.scrollTop = el.scrollHeight
      lastScrollTopRef.current = el.scrollTop
    }
  }, [messageCount])

  // Follow streamed tokens ONLY if the user has not scrolled up
  const lastContent = messages[messages.length - 1]?.content ?? ''
  useEffect(() => {
    if (userScrolledUpRef.current) return
    const el = scrollRef.current
    if (el) {
      el.scrollTop = el.scrollHeight
      lastScrollTopRef.current = el.scrollTop
    }
  }, [lastContent])

  const jumpToBottom = () => {
    userScrolledUpRef.current = false
    setShowJumpDown(false)
    const el = scrollRef.current
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
    }
  }

  const empty = messages.length === 0

  return (
    <div className={`chat ${isAgent ? 'mode-agent' : 'mode-rag'}`} style={{ position: 'relative' }}>
      <div
        className="chat-scroll"
        ref={scrollRef}
        onScroll={handleScroll}
        onWheel={handleWheel}
        onTouchMove={() => {
          userScrolledUpRef.current = true
        }}
      >
        {empty ? (
          <div className="welcome">
            <div className={`welcome-logo ${isAgent ? 'agent' : ''}`}>
              {isAgent ? <IconBot width={30} height={30} /> : <img src="/ragnify-logo.png" alt="Ragnify Logo" />}
            </div>
            <div className={`mode-badge ${isAgent ? 'agent' : 'rag'}`}>
              {isAgent ? t('modeAgent') : t('modeRag')}
            </div>
            <h1 className="welcome-title">
              {isAgent ? t('welcomeTitleAgent') : t('welcomeTitle')}
            </h1>
            <p className="welcome-sub">
              {isAgent ? t('welcomeSubAgent') : t('welcomeSub')}
            </p>

            {!hasDocuments && (
              <div className="welcome-note">
                <IconLayers width={16} height={16} />
                {t('welcomeNote')}
              </div>
            )}

            <div className="suggestions">
              {visibleSuggestions.map((s, i) => (
                <button
                  key={s}
                  className="suggestion"
                  disabled={!hasDocuments}
                  onClick={() => {
                    trackEvent(AnalyticsEvent.CHAT_SUGGESTION_CLICK, {
                      index: i + 1,
                      mode,
                    })
                    onSend(s)
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="messages">
            {messages.map((m, i) => (
              <MessageBubble
                key={m.id}
                message={m}
                isLast={i === messages.length - 1}
                isStreaming={isStreaming}
                onOpenSource={onOpenSource}
                onFeedback={onFeedback}
                onFollowup={onFollowup}
                onEditMessage={onEditMessage}
              />
            ))}
          </div>
        )}
      </div>

      {showJumpDown && (
        <button
          type="button"
          onClick={jumpToBottom}
          style={{
            position: 'absolute',
            bottom: '92px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 20,
            padding: '6px 14px',
            borderRadius: '999px',
            border: '1px solid rgba(148, 163, 184, 0.35)',
            background: 'var(--bg-panel, #1e293b)',
            color: 'var(--text-primary, #f8fafc)',
            fontSize: '12px',
            fontWeight: 600,
            boxShadow: '0 4px 14px rgba(0,0,0,0.2)',
            cursor: 'pointer',
          }}
        >
          ↓ Jump to bottom
        </button>
      )}

      <Composer onSend={onSend} onStop={onStop} isStreaming={isStreaming} />
    </div>
  )
}