import { useState } from 'react'
import { IconChat, IconMoon, IconPlus, IconSpark, IconSun, IconTrash } from '../lib/icons'
import { useSwipeDismiss } from '../hooks/useSwipeDismiss'
import { Filters } from './Filters'
import { useI18n, type TKey } from '../lib/i18n'
import type { ChatMode, Conversation, ModelInfo } from '../lib/types'

interface Props {
  open: boolean // mobile drawer state
  onClose: () => void
  conversations: Conversation[]
  activeId: string | null
  onNew: () => void
  onOpen: (id: string) => void
  onDelete: (id: string) => void
  theme: 'light' | 'dark'
  onToggleTheme: () => void
  onLogout?: () => void
  models: ModelInfo[]
  model: string
  onModelChange: (id: string) => void
  categories: string[]
  category: string
  onCategoryChange: (c: string) => void
  mode: ChatMode
  onModeChange: (mode: ChatMode) => void
}

const GROUP_KEYS: Record<string, TKey> = {
  today: 'groupToday',
  week: 'groupWeek',
  earlier: 'groupEarlier',
}

function groupByDate(items: Conversation[]) {
  const groups: Record<string, Conversation[]> = {}
  const now = Date.now()
  for (const c of items) {
    const days = (now - new Date(c.updated_at).getTime()) / 86400000
    const key = days < 1 ? 'today' : days < 7 ? 'week' : 'earlier'
    ;(groups[key] ??= []).push(c)
  }
  return groups
}

export function Sidebar({
  open,
  onClose,
  conversations,
  activeId,
  onNew,
  onOpen,
  onDelete,
  theme,
  onToggleTheme,
  onLogout,
  models,
  model,
  onModelChange,
  categories,
  category,
  onCategoryChange,
  mode,
  onModeChange,
}: Props) {
  const { t } = useI18n()
  const groups = groupByDate(conversations)
  const order = ['today', 'week', 'earlier']
  const swipe = useSwipeDismiss(onClose, 'left', open)

  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [confirmingLogout, setConfirmingLogout] = useState(false)

  const targetConv = conversations.find((c) => c.id === confirmingId)

  return (
    <aside
      className={`sidebar ${open ? 'open' : ''} ${swipe.swiping ? 'swiping' : ''}`}
      style={swipe.style}
      {...swipe.handlers}
    >
     <div className="brand">
  <div className="brand-logo">
    <img src="/ragnify-logo.png" alt="Ragnify Logo" />
  </div>

  <div>
    <div className="brand-title">Ragnify</div>
    <div className="brand-sub">{t('brandSub')}</div>
  </div>

  <button
    className="sidebar-close"
    onClick={onClose}
    title={t('hidePanel')}
  >
    ✕
  </button>
</div>

      <button className="btn-new" onClick={onNew}>
        <IconPlus /> {t('newChat')}
      </button>

      <div className="sidebar-filters">
        <span className="sidebar-filters-label">{t('searchSettings')}</span>
        <Filters
          models={models}
          model={model}
          onModelChange={onModelChange}
          categories={categories}
          category={category}
          onCategoryChange={onCategoryChange}
          mode={mode}
          onModeChange={onModeChange}
        />
      </div>

      <nav className="conv-list">
        {conversations.length === 0 && <p className="conv-empty">{t('historyEmpty')}</p>}
        {order.map((key) =>
          groups[key]?.length ? (
            <div key={key} className="conv-group">
              <div className="conv-group-label">{t(GROUP_KEYS[key])}</div>
              {groups[key].map((c) => (
                <div
                  key={c.id}
                  className={`conv-item ${c.id === activeId ? 'active' : ''}`}
                  onClick={() => onOpen(c.id)}
                >
                  <IconChat width={15} height={15} className="conv-icon" />
                  <span className="conv-title">{c.title}</span>
                  <button
                    className="conv-del"
                    title={t('deleteConversation')}
                    onClick={(e) => {
                      e.stopPropagation()
                      setConfirmingId(c.id)
                    }}
                  >
                    <IconTrash width={15} height={15} />
                  </button>
                </div>
              ))}
            </div>
          ) : null,
        )}
      </nav>

      <div className="sidebar-footer">
        <button className="theme-toggle" onClick={onToggleTheme}>
          {theme === 'dark' ? <IconSun /> : <IconMoon />}
          {theme === 'dark' ? t('themeLight') : t('themeDark')}
        </button>
        {onLogout && (
          <button
            type="button"
            className="theme-toggle"
            onClick={() => setConfirmingLogout(true)}
            title="Log out"
            style={{ marginLeft: '6px' }}
          >
            Log out
          </button>
        )}
      </div>

      {confirmingId && targetConv && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgba(0, 0, 0, 0.55)',
            backdropFilter: 'blur(2px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
          onClick={() => setConfirmingId(null)}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '380px',
              background: theme === 'dark' ? '#1e293b' : '#ffffff',
              color: theme === 'dark' ? '#f8fafc' : '#0f172a',
              borderRadius: '12px',
              padding: '24px',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.3)',
              border: theme === 'dark' ? '1px solid #334155' : '1px solid #e2e8f0',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: '0 0 8px', fontSize: '18px', fontWeight: 600 }}>Delete chat?</h3>
            <p style={{ margin: '0 0 20px', fontSize: '13px', opacity: 0.8, lineHeight: 1.5 }}>
              Are you sure you want to delete <strong>“{targetConv.title}”</strong>? This action cannot be undone.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setConfirmingId(null)}
                style={{
                  padding: '8px 14px',
                  borderRadius: '8px',
                  border: theme === 'dark' ? '1px solid #475569' : '1px solid #cbd5e1',
                  background: 'transparent',
                  color: 'inherit',
                  fontSize: '13px',
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                No, Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = confirmingId
                  setConfirmingId(null)
                  onDelete(id)
                }}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#dc2626',
                  color: '#ffffff',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
      {confirmingLogout && onLogout && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '16px',
          }}
          onClick={() => setConfirmingLogout(false)}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '380px',
              background: theme === 'dark' ? '#1e293b' : '#ffffff',
              color: theme === 'dark' ? '#f8fafc' : '#0f172a',
              borderRadius: '12px',
              padding: '20px',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: '0 0 8px', fontSize: '18px', fontWeight: 600 }}>Log out?</h3>
            <p style={{ margin: '0 0 20px', fontSize: '13px', opacity: 0.8, lineHeight: 1.5 }}>
              Are you sure? you want to logout.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setConfirmingLogout(false)}
                style={{
                  padding: '8px 14px',
                  borderRadius: '8px',
                  border: theme === 'dark' ? '1px solid #475569' : '1px solid #cbd5e1',
                  background: 'transparent',
                  color: 'inherit',
                  fontSize: '13px',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmingLogout(false)
                  onLogout()
                }}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#ef4444',
                  color: '#ffffff',
                  fontSize: '13px',
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                Yes, Log out
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  )
}