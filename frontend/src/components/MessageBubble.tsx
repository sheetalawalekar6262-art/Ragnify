import { useEffect, useState, type ComponentProps, type ReactNode } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { IconSpark, IconThumbDown, IconThumbUp } from '../lib/icons'
import { AnalyticsEvent, trackEvent } from '../lib/analytics'
import { injectCitations } from '../lib/citations'
import { AgentSteps } from './AgentSteps'
import { SourceList } from './SourceList'
import { useI18n } from '../lib/i18n'
import type { ChatMessage, Source } from '../lib/types'

interface Props {
  message: ChatMessage
  onOpenSource: (source: Source) => void
  onFeedback: (messageId: string, value: 'up' | 'down' | null) => void
  onFollowup: (question: string) => void
  onEditMessage?: (messageId: string, newText: string) => void
  isLast: boolean
  isStreaming?: boolean
}

export function MessageBubble({
  message,
  onOpenSource,
  onFeedback,
  onFollowup,
  onEditMessage,
  isLast,
  isStreaming,
}: Props) {
  const { t } = useI18n()
  const isUser = message.role === 'user'
  const steps = message.agent_steps ?? []
  const showCursor =
    message.streaming && !message.content && steps.length === 0
  const sources = message.sources ?? []

  const [sourcesOpen, setSourcesOpen] = useState(false)
  const [activeSource, setActiveSource] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draftText, setDraftText] = useState(message.content)

  useEffect(() => {
    setDraftText(message.content)
  }, [message.content])

  const [thinkingLong, setThinkingLong] = useState(false)
  useEffect(() => {
    if (!message.streaming || message.content || steps.length > 0) {
      setThinkingLong(false)
      return
    }
    const t = setTimeout(() => setThinkingLong(true), 4000)
    return () => clearTimeout(t)
  }, [message.streaming, message.content, steps.length])

  const [paused, setPaused] = useState(false)
  useEffect(() => {
    if (!message.streaming || !message.content) {
      setPaused(false)
      return
    }
    setPaused(false)
    const t = setTimeout(() => setPaused(true), 8000)
    return () => clearTimeout(t)
  }, [message.streaming, message.content])

  const goToCitation = (index: number) => {
    const source = sources[index]
    trackEvent(AnalyticsEvent.SOURCE_CITATION_CLICK, {
      index: index + 1,
      ...(source?.filename ? { filename: source.filename } : {}),
      ...(source?.page != null ? { page: source.page } : {}),
    })
    setSourcesOpen(true)
    setActiveSource(null)
    requestAnimationFrame(() => setActiveSource(index))
    if (source) {
      onOpenSource(source)
    }
  }

  const handleSourcesToggle = () => {
    const next = !sourcesOpen
    trackEvent(AnalyticsEvent.SOURCES_TOGGLE, {
      open: next,
      count: sources.length,
    })
    setSourcesOpen(next)
  }

  const handleFeedback = (value: 'up' | 'down') => {
    const next = message.feedback === value ? null : value
    trackEvent(AnalyticsEvent.ANSWER_FEEDBACK, { value: next ?? 'clear' })
    onFeedback(message.serverId ?? message.id, next)
  }

  const handleCopy = async () => {
    if (!message.content) return
    try {
      await navigator.clipboard.writeText(message.content)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // ignore clipboard errors
    }
  }

  const handleSaveEdit = () => {
    const trimmed = draftText.trim()
    if (!trimmed || !onEditMessage) return
    setEditing(false)
    onEditMessage(message.id, trimmed)
  }

  const withCites = (children: ReactNode) =>
    injectCitations(children, sources.length, goToCitation, (n) => t('sourceN', { n }))
  const mdComponents = {
    a: (a: ComponentProps<'a'>) => (
      <a
        href={a.href}
        target="_blank"
        rel="noopener noreferrer"
        style={{ color: '#2563eb', textDecoration: 'underline' }}
      >
        {a.children}
      </a>
    ),
    p: (p: ComponentProps<'p'>) => <p>{withCites(p.children)}</p>,
    li: (p: ComponentProps<'li'>) => <li>{withCites(p.children)}</li>,
    td: (p: ComponentProps<'td'>) => <td>{withCites(p.children)}</td>,
    strong: (p: ComponentProps<'strong'>) => <strong>{withCites(p.children)}</strong>,
    em: (p: ComponentProps<'em'>) => <em>{withCites(p.children)}</em>,
  }

  const topScore = sources.length > 0 ? Math.max(...sources.map((s) => s.score ?? 0)) : 0
  const confidence =
    sources.length >= 2 && topScore >= 0.55
      ? { label: 'High Evidence', bg: 'rgba(22, 163, 74, 0.12)', color: '#15803d' }
      : topScore >= 0.32
        ? { label: 'Medium Evidence', bg: 'rgba(217, 119, 6, 0.12)', color: '#b45309' }
        : { label: 'Low Evidence', bg: 'rgba(220, 38, 38, 0.12)', color: '#b91c1c' }

  return (
    <div className={`msg ${isUser ? 'msg-user' : 'msg-ai'}`}>
      {!isUser && (
        <div className="msg-avatar">
          <IconSpark width={16} height={16} />
        </div>
      )}
      <div className="msg-body">
        {!isUser && (steps.length > 0 || (message.streaming && message.agent_steps)) && (
          <AgentSteps
            steps={steps}
            streaming={Boolean(message.streaming && !message.content)}
          />
        )}
        {(isUser || showCursor || message.content) && (
          <div className={`bubble ${isUser ? 'bubble-user' : 'bubble-ai'}`}>
            {showCursor ? (
              <div className="typing-wrap">
                <div className="typing">
                  <span /><span /><span />
                </div>
                {thinkingLong && <div className="thinking-note">{t('modelThinking')}</div>}
              </div>
            ) : isUser ? (
              editing ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: '260px' }}>
                  <textarea
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    rows={3}
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        handleSaveEdit()
                      } else if (e.key === 'Escape') {
                        setEditing(false)
                        setDraftText(message.content)
                      }
                    }}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: '1px solid rgba(255,255,255,0.35)',
                      background: 'rgba(0,0,0,0.18)',
                      color: 'inherit',
                      font: 'inherit',
                      resize: 'vertical',
                    }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(false)
                        setDraftText(message.content)
                      }}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '6px',
                        border: '1px solid rgba(255,255,255,0.3)',
                        background: 'transparent',
                        color: 'inherit',
                        fontSize: '12px',
                        cursor: 'pointer',
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveEdit}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '6px',
                        border: 'none',
                        background: '#ffffff',
                        color: '#111827',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Save & Ask
                    </button>
                  </div>
                </div>
              ) : (
                <span className="bubble-plain">{message.content}</span>
              )
            ) : (
              <div className="markdown">
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents}>
                  {message.content}
                </ReactMarkdown>
                {message.streaming && <span className="caret" />}
                {message.streaming && paused && (
                  <span className="thinking-note inline">{t('providerSlow')}</span>
                )}
              </div>
            )}
          </div>
        )}

        {isUser && !editing && !isStreaming && onEditMessage && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
            <button
              type="button"
              onClick={() => setEditing(true)}
              title="Edit question and re-run"
              style={{
                background: 'transparent',
                border: 'none',
                color: 'inherit',
                opacity: 0.65,
                fontSize: '12px',
                cursor: 'pointer',
                padding: '2px 6px',
              }}
            >
              ✎ Edit question
            </button>
          </div>
        )}

        {!isUser && !message.streaming && sources.length > 0 && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '4px 10px',
              borderRadius: '999px',
              fontSize: '12px',
              fontWeight: 600,
              background: confidence.bg,
              color: confidence.color,
              marginTop: '8px',
            }}
          >
            <span>● {confidence.label}</span>
            <span style={{ opacity: 0.78, fontWeight: 500 }}>
              Top match {Math.round(topScore * 100)}% · {sources.length} sources
            </span>
          </div>
        )}

        {!isUser && sources.length > 0 && (
          <SourceList
            sources={sources}
            open={sourcesOpen}
            onToggle={handleSourcesToggle}
            activeIndex={activeSource}
            onOpenSource={onOpenSource}
          />
        )}

        {!isUser && !message.streaming && message.content && (
          <div className="msg-feedback" style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px' }}>
            <button
              type="button"
              className="fb-btn"
              onClick={handleCopy}
              title="Copy answer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '4px 9px',
                fontSize: '12px',
                width: 'auto',
                cursor: 'pointer',
              }}
            >
              {copied ? '✓ Copied' : '⧉ Copy'}
            </button>
            <button
              type="button"
              className={`fb-btn ${message.feedback === 'up' ? 'active' : ''}`}
              onClick={() => handleFeedback('up')}
              title={t('feedbackUp')}
              style={{
                cursor: 'pointer',
                padding: '4px 8px',
                borderRadius: '6px',
                background: message.feedback === 'up' ? 'rgba(22, 163, 74, 0.16)' : undefined,
                color: message.feedback === 'up' ? '#16a34a' : undefined,
                borderColor: message.feedback === 'up' ? '#16a34a' : undefined,
              }}
            >
              <IconThumbUp width={15} height={15} />
            </button>
            <button
              type="button"
              className={`fb-btn ${message.feedback === 'down' ? 'active' : ''}`}
              onClick={() => handleFeedback('down')}
              title={t('feedbackDown')}
              style={{
                cursor: 'pointer',
                padding: '4px 8px',
                borderRadius: '6px',
                background: message.feedback === 'down' ? 'rgba(220, 38, 38, 0.16)' : undefined,
                color: message.feedback === 'down' ? '#dc2626' : undefined,
                borderColor: message.feedback === 'down' ? '#dc2626' : undefined,
              }}
            >
              <IconThumbDown width={15} height={15} />
            </button>
          </div>
        )}

        {!isUser && isLast && !message.streaming && (message.followups?.length ?? 0) > 0 && (
          <div className="msg-followups">
            {message.followups!.map((q) => (
              <button key={q} className="followup-chip" onClick={() => onFollowup(q)}>
                {q}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}