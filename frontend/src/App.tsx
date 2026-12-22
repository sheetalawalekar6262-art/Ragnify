// import { useCallback, useEffect, useMemo, useState } from 'react'
// import { jsPDF } from 'jspdf'
// import './App.css'
// import './styles/chat.css'
// import './styles/documents.css'
// import './styles/search.css'
// import './styles/provider-error.css'
// import { Sidebar } from './components/Sidebar'
// import { TopBar } from './components/TopBar'
// import { ChatView } from './components/ChatView'
// import { SearchView } from './components/SearchView'
// import { DocumentsPanel } from './components/DocumentsPanel'
// import { DocumentViewer } from './components/DocumentViewer'
// import { ProviderErrorModal, isProviderError } from './components/ProviderErrorModal'
// import { useChat } from './hooks/useChat'
// import { AnalyticsEvent, trackEvent } from './lib/analytics'
// import { useI18n } from './lib/i18n'
// import { api } from './lib/api'
// import { initialPref, stripPrefParams } from './lib/prefs'
// import type { ChatMode, Conversation, DocumentItem, ModelInfo, Source } from './lib/types'

// type Theme = 'light' | 'dark'
// const THEMES: readonly Theme[] = ['light', 'dark']
// const MODES: readonly ChatMode[] = ['rag', 'agent', 'search']

// export default function App() {
//   const { lang } = useI18n()

//   const systemTheme = (): Theme =>
//     window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
//   const [theme, setTheme] = useState<Theme>(() => initialPref('theme', THEMES, systemTheme()))
//   useEffect(() => {
//     document.documentElement.dataset.theme = theme
//     localStorage.setItem('theme', theme)
//   }, [theme])

//   const [mode, setMode] = useState<ChatMode>(() => initialPref('mode', MODES, 'rag'))
//   useEffect(() => {
//     localStorage.setItem('mode', mode)
//   }, [mode])

//   useEffect(() => {
//     stripPrefParams(['lang', 'theme', 'mode'])
//   }, [])

//   const [models, setModels] = useState<ModelInfo[]>([])
//   const [model, setModel] = useState('mock')
//   useEffect(() => {
//     api.listModels().then((m) => {
//       setModels(m)
//       const firstAvailable = m.find((x) => x.available)
//       if (firstAvailable) setModel(firstAvailable.id)
//     })
//   }, [])

//   const [documents, setDocuments] = useState<DocumentItem[]>([])
//   const [categories, setCategories] = useState<string[]>([])
//   const [category, setCategory] = useState('All')
//   const isWide = typeof window !== 'undefined' && window.innerWidth > 1160
//   const [docsOpen, setDocsOpen] = useState(isWide)
//   const [sidebarOpen, setSidebarOpen] = useState(false)
//   const [viewerSource, setViewerSource] = useState<Source | null>(null)

//   const refreshDocs = useCallback(async () => {
//     const [docs, cats] = await Promise.all([api.listDocuments(), api.listCategories()])
//     setDocuments(docs)
//     setCategories(cats)
//   }, [])
//   useEffect(() => {
//     refreshDocs()
//   }, [refreshDocs])

//   useEffect(() => {
//     if (!documents.some((d) => d.status === 'processing')) return
//     const t = setInterval(refreshDocs, 1500)
//     return () => clearInterval(t)
//   }, [documents, refreshDocs])

//   const [conversations, setConversations] = useState<Conversation[]>([])
//   const [conversationId, setConversationId] = useState<string | null>(null)
//   const refreshConversations = useCallback(async () => {
//     setConversations(await api.listConversations())
//   }, [])
//   useEffect(() => {
//     refreshConversations()
//   }, [refreshConversations])

//   const handleTitle = useCallback((cid: string, title: string) => {
//     setConversations((prev) => prev.map((c) => (c.id === cid ? { ...c, title } : c)))
//   }, [])
//   const onFinishedWithTitle = useCallback(() => {
//     refreshConversations()
//     setTimeout(refreshConversations, 6000)
//   }, [refreshConversations])
//   const [providerError, setProviderError] = useState<string | null>(null)
//   const { messages, isStreaming, send, stop, reset, truncateAt, setFeedback } = useChat({
//     conversationId,
//     setConversationId,
//     onFinished: onFinishedWithTitle,
//     onError: (msg) => {
//       if (isProviderError(msg)) {
//         setProviderError(msg)
//         trackEvent(AnalyticsEvent.PROVIDER_ERROR_MODAL, {
//           model,
//           message: msg.slice(0, 120),
//         })
//       }
//     },
//     onTitle: handleTitle,
//   })

//   const visibleDocs = useMemo(
//     () => documents.filter((d) => !d.pair_key || !d.lang || d.lang === lang),
//     [documents, lang],
//   )
//   const readyDocs = useMemo(
//     () => visibleDocs.filter((d) => d.status === 'ready').length,
//     [visibleDocs],
//   )

//   const resetChat = useCallback(() => {
//     setConversationId(null)
//     reset([])
//     setSidebarOpen(false)
//   }, [reset])

//   const newChat = useCallback(() => {
//     trackEvent(AnalyticsEvent.CHAT_NEW)
//     resetChat()
//   }, [resetChat])

//   const openConversation = useCallback(
//     async (id: string) => {
//       try {
//         const detail = await api.getConversation(id)
//         setConversationId(id)
//         if (detail.model) setModel(detail.model)
//         reset(detail.messages)
//         setSidebarOpen(false)
//       } catch (e) {
//         trackEvent(AnalyticsEvent.CONVERSATION_OPEN_ERROR, {
//           conversation_id: id,
//           message: (e instanceof Error ? e.message : 'open_failed').slice(0, 120),
//         })
//       }
//     },
//     [reset],
//   )

//   const deleteConversation = useCallback(
//     async (id: string) => {
//       try {
//         await api.deleteConversation(id)
//         if (id === conversationId) resetChat()
//         refreshConversations()
//       } catch (e) {
//         trackEvent(AnalyticsEvent.CONVERSATION_DELETE_ERROR, {
//           conversation_id: id,
//           message: (e instanceof Error ? e.message : 'delete_failed').slice(0, 120),
//         })
//       }
//     },
//     [conversationId, resetChat, refreshConversations],
//   )

//   useEffect(() => {
//     const mq = window.matchMedia('(max-width: 1160px)')
//     const update = () => {
//       const overlay = (sidebarOpen || docsOpen) && mq.matches
//       document.body.classList.toggle('no-scroll', overlay)
//     }
//     update()
//     mq.addEventListener('change', update)
//     return () => {
//       mq.removeEventListener('change', update)
//       document.body.classList.remove('no-scroll')
//     }
//   }, [sidebarOpen, docsOpen])

//   const handleSend = useCallback(
//     (text: string) => {
//       trackEvent(AnalyticsEvent.CHAT_MESSAGE_SEND, {
//         model,
//         category: category === 'All' ? 'all' : category,
//         mode,
//       })
//       send(text, {
//         model,
//         category: category === 'All' ? null : category,
//         lang,
//         mode,
//       })
//     },
//     [send, model, category, lang, mode],
//   )

//   const handleEditMessage = useCallback(
//     (messageId: string, newText: string) => {
//       truncateAt(messageId)
//       handleSend(newText)
//     },
//     [truncateAt, handleSend],
//   )

//   const handleExportReport = useCallback(() => {
//     if (!messages.length) return
//     const activeConv = conversations.find((c) => c.id === conversationId)
//     const title = activeConv?.title || 'RAG Audit Report'

//     const doc = new jsPDF({ unit: 'pt', format: 'a4' })
//     const pageWidth = doc.internal.pageSize.getWidth()
//     const pageHeight = doc.internal.pageSize.getHeight()
//     const margin = 44
//     const maxLineWidth = pageWidth - margin * 2
//     let y = 50

//     const ensureSpace = (needed: number) => {
//       if (y + needed > pageHeight - margin) {
//         doc.addPage()
//         y = 50
//       }
//     }

//     // Header
//     doc.setFont('helvetica', 'bold')
//     doc.setFontSize(18)
//     doc.setTextColor(15, 23, 42)
//     const titleLines = doc.splitTextToSize(title, maxLineWidth)
//     doc.text(titleLines, margin, y)
//     y += titleLines.length * 22 + 4

//     doc.setFont('helvetica', 'normal')
//     doc.setFontSize(10)
//     doc.setTextColor(100, 116, 139)
//     doc.text(
//       `Generated: ${new Date().toLocaleString()}  |  Mode: ${mode.toUpperCase()}  |  Model: ${model}  |  Docs: ${readyDocs}`,
//       margin,
//       y,
//     )
//     y += 14

//     doc.setDrawColor(203, 213, 225)
//     doc.line(margin, y, pageWidth - margin, y)
//     y += 20

//     messages.forEach((m, idx) => {
//       if (m.role === 'user') {
//         ensureSpace(50)
//         doc.setFont('helvetica', 'bold')
//         doc.setFontSize(10)
//         doc.setTextColor(37, 99, 235)
//         doc.text(`QUESTION ${Math.floor(idx / 2) + 1}`, margin, y)
//         y += 14

//         doc.setFont('helvetica', 'bold')
//         doc.setFontSize(12)
//         doc.setTextColor(17, 24, 39)
//         const qLines = doc.splitTextToSize(m.content, maxLineWidth)
//         qLines.forEach((line: string) => {
//           ensureSpace(18)
//           doc.text(line, margin, y)
//           y += 16
//         })
//         y += 8
//       } else {
//         ensureSpace(45)
//         doc.setFont('helvetica', 'bold')
//         doc.setFontSize(10)
//         doc.setTextColor(5, 150, 105)
//         doc.text('ASSISTANT ANSWER', margin, y)
//         y += 14

//         doc.setFont('helvetica', 'normal')
//         doc.setFontSize(11)
//         doc.setTextColor(30, 41, 59)
//         const cleanAnswer = (m.content || '(No content)')
//           .replace(/\*\*/g, '')
//           .replace(/#{1,6}\s*/g, '')
//         const aLines = doc.splitTextToSize(cleanAnswer, maxLineWidth)
//         aLines.forEach((line: string) => {
//           ensureSpace(16)
//           doc.text(line, margin, y)
//           y += 15
//         })
//         y += 8

//         if (m.sources && m.sources.length > 0) {
//           ensureSpace(35)
//           doc.setFont('helvetica', 'bold')
//           doc.setFontSize(10)
//           doc.setTextColor(180, 83, 9)
//           doc.text(`VERIFIED CITATIONS (${m.sources.length})`, margin, y)
//           y += 14

//           m.sources.forEach((s, sIdx) => {
//             ensureSpace(30)
//             const pageStr = s.page != null ? ` · Page ${s.page}` : ''
//             const scoreStr = s.score != null ? ` · Match ${Math.round(s.score * 100)}%` : ''
//             doc.setFont('helvetica', 'bold')
//             doc.setFontSize(10)
//             doc.setTextColor(51, 65, 85)
//             doc.text(`[${sIdx + 1}] ${s.filename}${pageStr}${scoreStr}`, margin + 8, y)
//             y += 13

//             if (s.snippet) {
//               doc.setFont('helvetica', 'italic')
//               doc.setFontSize(9.5)
//               doc.setTextColor(100, 116, 139)
//               const snipLines = doc.splitTextToSize(`"${s.snippet}"`, maxLineWidth - 16)
//               snipLines.forEach((line: string) => {
//                 ensureSpace(14)
//                 doc.text(line, margin + 14, y)
//                 y += 13
//               })
//             }
//             y += 4
//           })
//         }

//         ensureSpace(18)
//         doc.setDrawColor(226, 232, 240)
//         doc.line(margin, y, pageWidth - margin, y)
//         y += 18
//       }
//     })

//     const filename = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'rag-audit-report'}.pdf`
//     doc.save(filename)
//   }, [messages, conversations, conversationId, mode, model, readyDocs])

//   const handleModeChange = useCallback(
//     (next: ChatMode) => {
//       if (next === mode) return
//       trackEvent(AnalyticsEvent.MODE_CHANGE, { from: mode, mode: next })
//       setMode(next)
//     },
//     [mode],
//   )

//   const handleModelChange = useCallback((id: string) => {
//     trackEvent(AnalyticsEvent.MODEL_CHANGE, { model: id })
//     setModel(id)
//   }, [])

//   const handleCategoryChange = useCallback((c: string) => {
//     trackEvent(AnalyticsEvent.CATEGORY_FILTER, { category: c })
//     setCategory(c)
//   }, [])

//   const handleToggleTheme = useCallback(() => {
//     const next = theme === 'dark' ? 'light' : 'dark'
//     trackEvent(AnalyticsEvent.THEME_TOGGLE, { theme: next })
//     setTheme(next)
//   }, [theme])

//   const handleOpenSource = useCallback((source: Source) => {
//     trackEvent(AnalyticsEvent.SOURCE_CLICK, {
//       filename: source.filename,
//       ...(source.page != null ? { page: source.page } : {}),
//     })
//     setViewerSource(source)
//   }, [])

//   const handleMessageFeedback = useCallback(
//     (messageId: string, value: 'up' | 'down' | null) => {
//       setFeedback(messageId, value)
//       api.messageFeedback(messageId, value).catch(() => {})
//     },
//     [setFeedback],
//   )

//   const handleFollowup = useCallback(
//     (question: string) => {
//       trackEvent(AnalyticsEvent.FOLLOWUP_CLICK, {})
//       handleSend(question)
//     },
//     [handleSend],
//   )

//   const handleToggleDocs = useCallback(() => {
//     setDocsOpen((v) => {
//       const next = !v
//       trackEvent(AnalyticsEvent.DOCS_PANEL_TOGGLE, { open: next })
//       return next
//     })
//   }, [])

//   return (
//     <div className="app">
//       <Sidebar
//         open={sidebarOpen}
//         onClose={() => setSidebarOpen(false)}
//         conversations={conversations}
//         activeId={conversationId}
//         onNew={newChat}
//         onOpen={openConversation}
//         onDelete={deleteConversation}
//         theme={theme}
//         onToggleTheme={handleToggleTheme}
//         models={models}
//         model={model}
//         onModelChange={handleModelChange}
//         categories={categories}
//         category={category}
//         onCategoryChange={handleCategoryChange}
//         mode={mode}
//         onModeChange={handleModeChange}
//       />

//       <main className="main">
//         <TopBar
//           models={models}
//           model={model}
//           onModelChange={handleModelChange}
//           categories={categories}
//           category={category}
//           onCategoryChange={handleCategoryChange}
//           mode={mode}
//           onModeChange={handleModeChange}
//           docsOpen={docsOpen}
//           onToggleDocs={handleToggleDocs}
//           readyDocs={readyDocs}
//           onMenu={() => setSidebarOpen(true)}
//           canExport={messages.length > 0 && !isStreaming}
//           onExportReport={handleExportReport}
//         />
//         {mode === 'search' ? (
//           <SearchView
//             documents={documents}
//             category={category}
//             onOpenSource={handleOpenSource}
//           />
//         ) : (
//           <ChatView
//             messages={messages}
//             isStreaming={isStreaming}
//             onSend={handleSend}
//             onStop={stop}
//             documents={documents}
//             onOpenSource={handleOpenSource}
//             onFeedback={handleMessageFeedback}
//             onFollowup={handleFollowup}
//             onEditMessage={handleEditMessage}
//             mode={mode}
//           />
//         )}
//       </main>

//       {docsOpen && (
//         <DocumentsPanel
//           documents={documents}
//           categories={categories}
//           onUploaded={refreshDocs}
//           onDeleted={refreshDocs}
//           onOpenSource={handleOpenSource}
//           onClose={() => setDocsOpen(false)}
//         />
//       )}

//       {(sidebarOpen || docsOpen) && (
//         <div
//           className="drawer-backdrop"
//           onClick={() => {
//             setSidebarOpen(false)
//             setDocsOpen(false)
//           }}
//         />
//       )}

//       <DocumentViewer source={viewerSource} onClose={() => setViewerSource(null)} />

//       {providerError && (
//         <ProviderErrorModal
//           message={providerError}
//           onClose={() => setProviderError(null)}
//         />
//       )}
//     </div>
//   )
// }
import { AuthPage } from './components/AuthPage'
import { api, clearToken, getToken, type AuthUser } from './lib/api'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { jsPDF } from 'jspdf'
import './App.css'
import './styles/chat.css'
import './styles/documents.css'
import './styles/search.css'
import './styles/provider-error.css'
import { Sidebar } from './components/Sidebar'
import { TopBar } from './components/TopBar'
import { ChatView } from './components/ChatView'
import { SearchView } from './components/SearchView'
import { DocumentsPanel } from './components/DocumentsPanel'
import { DocumentViewer } from './components/DocumentViewer'
import { AboutUsModal } from './components/AboutUs'
import { ProviderErrorModal, isProviderError } from './components/ProviderErrorModal'
import { useChat } from './hooks/useChat'
import { AnalyticsEvent, trackEvent } from './lib/analytics'
import { useI18n } from './lib/i18n'
// import { api } from './lib/api'
import { initialPref, stripPrefParams } from './lib/prefs'
import type { ChatMode, Conversation, DocumentItem, ModelInfo, Source } from './lib/types'

type Theme = 'light' | 'dark'
const THEMES: readonly Theme[] = ['light', 'dark']
const MODES: readonly ChatMode[] = ['rag', 'agent', 'search']

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [authChecking, setAuthChecking] = useState(true)

  useEffect(() => {
    if (!getToken()) {
      setAuthChecking(false)
      return
    }
    api
      .me()
      .then(setUser)
      .catch(() => clearToken())
      .finally(() => setAuthChecking(false))
  }, [])
  const { lang } = useI18n()

  const systemTheme = (): Theme =>
    window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  const [theme, setTheme] = useState<Theme>(() => initialPref('theme', THEMES, systemTheme()))
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('theme', theme)
  }, [theme])

  const [mode, setMode] = useState<ChatMode>(() => initialPref('mode', MODES, 'rag'))
  useEffect(() => {
    localStorage.setItem('mode', mode)
  }, [mode])

  useEffect(() => {
    stripPrefParams(['lang', 'theme', 'mode'])
  }, [])

  const [models, setModels] = useState<ModelInfo[]>([])
  const [model, setModel] = useState('mock')
  useEffect(() => {
    api.listModels().then((m) => {
      setModels(m)
      const firstAvailable = m.find((x) => x.available)
      if (firstAvailable) setModel(firstAvailable.id)
    })
  }, [])

  const [documents, setDocuments] = useState<DocumentItem[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [category, setCategory] = useState('All')
  const isWide = typeof window !== 'undefined' && window.innerWidth > 1160
  const [docsOpen, setDocsOpen] = useState(isWide)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [viewerSource, setViewerSource] = useState<Source | null>(null)
  const [aboutOpen, setAboutOpen] = useState(false)

  const refreshDocs = useCallback(async () => {
    const [docs, cats] = await Promise.all([api.listDocuments(), api.listCategories()])
    setDocuments(docs)
    setCategories(cats)
  }, [])
  useEffect(() => {
    refreshDocs()
  }, [refreshDocs])

  useEffect(() => {
    if (!documents.some((d) => d.status === 'processing')) return
    const t = setInterval(refreshDocs, 1500)
    return () => clearInterval(t)
  }, [documents, refreshDocs])

  const [conversations, setConversations] = useState<Conversation[]>([])
  const [conversationId, setConversationId] = useState<string | null>(null)
  const refreshConversations = useCallback(async () => {
    setConversations(await api.listConversations())
  }, [])
  useEffect(() => {
    refreshConversations()
  }, [refreshConversations])

  const handleTitle = useCallback((cid: string, title: string) => {
    setConversations((prev) => prev.map((c) => (c.id === cid ? { ...c, title } : c)))
  }, [])
  const onFinishedWithTitle = useCallback(() => {
    refreshConversations()
    setTimeout(refreshConversations, 6000)
  }, [refreshConversations])
  const [providerError, setProviderError] = useState<string | null>(null)
  const { messages, isStreaming, send, stop, reset, truncateAt, setFeedback } = useChat({
    conversationId,
    setConversationId,
    onFinished: onFinishedWithTitle,
    onError: (msg) => {
      if (isProviderError(msg)) {
        setProviderError(msg)
        trackEvent(AnalyticsEvent.PROVIDER_ERROR_MODAL, {
          model,
          message: msg.slice(0, 120),
        })
      }
    },
    onTitle: handleTitle,
  })

  const visibleDocs = useMemo(
    () => documents.filter((d) => !d.pair_key || !d.lang || d.lang === lang),
    [documents, lang],
  )
  const readyDocs = useMemo(
    () => visibleDocs.filter((d) => d.status === 'ready').length,
    [visibleDocs],
  )

  const resetChat = useCallback(() => {
    setConversationId(null)
    reset([])
    setSidebarOpen(false)
  }, [reset])

  const newChat = useCallback(() => {
    trackEvent(AnalyticsEvent.CHAT_NEW)
    resetChat()
  }, [resetChat])

  const openConversation = useCallback(
    async (id: string) => {
      try {
        const detail = await api.getConversation(id)
        setConversationId(id)
        if (detail.model) setModel(detail.model)
        reset(detail.messages)
        setSidebarOpen(false)
      } catch (e) {
        trackEvent(AnalyticsEvent.CONVERSATION_OPEN_ERROR, {
          conversation_id: id,
          message: (e instanceof Error ? e.message : 'open_failed').slice(0, 120),
        })
      }
    },
    [reset],
  )

  const deleteConversation = useCallback(
    async (id: string) => {
      try {
        await api.deleteConversation(id)
        if (id === conversationId) resetChat()
        refreshConversations()
      } catch (e) {
        trackEvent(AnalyticsEvent.CONVERSATION_DELETE_ERROR, {
          conversation_id: id,
          message: (e instanceof Error ? e.message : 'delete_failed').slice(0, 120),
        })
      }
    },
    [conversationId, resetChat, refreshConversations],
  )

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1160px)')
    const update = () => {
      const overlay = (sidebarOpen || docsOpen) && mq.matches
      document.body.classList.toggle('no-scroll', overlay)
    }
    update()
    mq.addEventListener('change', update)
    return () => {
      mq.removeEventListener('change', update)
      document.body.classList.remove('no-scroll')
    }
  }, [sidebarOpen, docsOpen])

  const handleSend = useCallback(
    (text: string) => {
      trackEvent(AnalyticsEvent.CHAT_MESSAGE_SEND, {
        model,
        category: category === 'All' ? 'all' : category,
        mode,
      })
      send(text, {
        model,
        category: category === 'All' ? null : category,
        lang,
        mode,
      })
    },
    [send, model, category, lang, mode],
  )

  const handleEditMessage = useCallback(
    (messageId: string, newText: string) => {
      truncateAt(messageId)
      handleSend(newText)
    },
    [truncateAt, handleSend],
  )

  const handleExportReport = useCallback(() => {
    if (!messages.length) return
    const activeConv = conversations.find((c) => c.id === conversationId)
    const title = activeConv?.title || 'RAG Audit Report'

    const doc = new jsPDF({ unit: 'pt', format: 'a4' })
    const pageWidth = doc.internal.pageSize.getWidth()
    const pageHeight = doc.internal.pageSize.getHeight()
    const margin = 44
    const maxLineWidth = pageWidth - margin * 2
    let y = 50

    const ensureSpace = (needed: number) => {
      if (y + needed > pageHeight - margin) {
        doc.addPage()
        y = 50
      }
    }

    // Header
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(18)
    doc.setTextColor(15, 23, 42)
    const titleLines = doc.splitTextToSize(title, maxLineWidth)
    doc.text(titleLines, margin, y)
    y += titleLines.length * 22 + 4

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor(100, 116, 139)
    doc.text(
      `Generated: ${new Date().toLocaleString()}  |  Mode: ${mode.toUpperCase()}  |  Model: ${model}  |  Docs: ${readyDocs}`,
      margin,
      y,
    )
    y += 14

    doc.setDrawColor(203, 213, 225)
    doc.line(margin, y, pageWidth - margin, y)
    y += 20

    messages.forEach((m, idx) => {
      if (m.role === 'user') {
        ensureSpace(50)
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(10)
        doc.setTextColor(37, 99, 235)
        doc.text(`QUESTION ${Math.floor(idx / 2) + 1}`, margin, y)
        y += 14

        doc.setFont('helvetica', 'bold')
        doc.setFontSize(12)
        doc.setTextColor(17, 24, 39)
        const qLines = doc.splitTextToSize(m.content, maxLineWidth)
        qLines.forEach((line: string) => {
          ensureSpace(18)
          doc.text(line, margin, y)
          y += 16
        })
        y += 8
      } else {
        ensureSpace(45)
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(10)
        doc.setTextColor(5, 150, 105)
        doc.text('ASSISTANT ANSWER', margin, y)
        y += 14

        doc.setFont('helvetica', 'normal')
        doc.setFontSize(11)
        doc.setTextColor(30, 41, 59)
        const cleanAnswer = (m.content || '(No content)')
          .replace(/\*\*/g, '')
          .replace(/#{1,6}\s*/g, '')
        const aLines = doc.splitTextToSize(cleanAnswer, maxLineWidth)
        aLines.forEach((line: string) => {
          ensureSpace(16)
          doc.text(line, margin, y)
          y += 15
        })
        y += 8

        if (m.sources && m.sources.length > 0) {
          ensureSpace(35)
          doc.setFont('helvetica', 'bold')
          doc.setFontSize(10)
          doc.setTextColor(180, 83, 9)
          doc.text(`VERIFIED CITATIONS (${m.sources.length})`, margin, y)
          y += 14

          m.sources.forEach((s, sIdx) => {
            ensureSpace(30)
            const pageStr = s.page != null ? ` · Page ${s.page}` : ''
            const scoreStr = s.score != null ? ` · Match ${Math.round(s.score * 100)}%` : ''
            doc.setFont('helvetica', 'bold')
            doc.setFontSize(10)
            doc.setTextColor(51, 65, 85)
            doc.text(`[${sIdx + 1}] ${s.filename}${pageStr}${scoreStr}`, margin + 8, y)
            y += 13

            if (s.snippet) {
              doc.setFont('helvetica', 'italic')
              doc.setFontSize(9.5)
              doc.setTextColor(100, 116, 139)
              const snipLines = doc.splitTextToSize(`"${s.snippet}"`, maxLineWidth - 16)
              snipLines.forEach((line: string) => {
                ensureSpace(14)
                doc.text(line, margin + 14, y)
                y += 13
              })
            }
            y += 4
          })
        }

        ensureSpace(18)
        doc.setDrawColor(226, 232, 240)
        doc.line(margin, y, pageWidth - margin, y)
        y += 18
      }
    })

    const filename = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'rag-audit-report'}.pdf`
    doc.save(filename)
  }, [messages, conversations, conversationId, mode, model, readyDocs])

  const handleModeChange = useCallback(
    (next: ChatMode) => {
      if (next === mode) return
      trackEvent(AnalyticsEvent.MODE_CHANGE, { from: mode, mode: next })
      setMode(next)
    },
    [mode],
  )

  const handleModelChange = useCallback((id: string) => {
    trackEvent(AnalyticsEvent.MODEL_CHANGE, { model: id })
    setModel(id)
  }, [])

  const handleCategoryChange = useCallback((c: string) => {
    trackEvent(AnalyticsEvent.CATEGORY_FILTER, { category: c })
    setCategory(c)
  }, [])

  const handleToggleTheme = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark'
    trackEvent(AnalyticsEvent.THEME_TOGGLE, { theme: next })
    setTheme(next)
  }, [theme])

  const handleLogout = useCallback(() => {
    clearToken()
    setUser(null)
    setConversations([])
    setDocuments([])
    setMessages([])
    setActiveConversationId(null)
  }, [])

  const handleOpenSource = useCallback((source: Source) => {
    trackEvent(AnalyticsEvent.SOURCE_CLICK, {
      filename: source.filename,
      ...(source.page != null ? { page: source.page } : {}),
    })
    setViewerSource(source)
  }, [])

  const handleMessageFeedback = useCallback(
    (messageId: string, value: 'up' | 'down' | null) => {
      setFeedback(messageId, value)
      api.messageFeedback(messageId, value).catch(() => {})
    },
    [setFeedback],
  )

  const handleFollowup = useCallback(
    (question: string) => {
      trackEvent(AnalyticsEvent.FOLLOWUP_CLICK, {})
      handleSend(question)
    },
    [handleSend],
  )

  const handleToggleDocs = useCallback(() => {
    setDocsOpen((v) => {
      const next = !v
      trackEvent(AnalyticsEvent.DOCS_PANEL_TOGGLE, { open: next })
      return next
    })
  }, [])
if (authChecking) return null
  if (!user) return <AuthPage onSuccess={setUser} />
  return (
    <div className="app">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        conversations={conversations}
        activeId={conversationId}
        onNew={newChat}
        onOpen={openConversation}
        onDelete={deleteConversation}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onLogout={handleLogout}
        models={models}
        model={model}
        onModelChange={handleModelChange}
        categories={categories}
        category={category}
        onCategoryChange={handleCategoryChange}
        mode={mode}
        onModeChange={handleModeChange}
      />

      <main className="main">
        <TopBar
          models={models}
          model={model}
          onModelChange={handleModelChange}
          categories={categories}
          category={category}
          onCategoryChange={handleCategoryChange}
          mode={mode}
          onModeChange={handleModeChange}
          docsOpen={docsOpen}
          onToggleDocs={handleToggleDocs}
          readyDocs={readyDocs}
          onMenu={() => setSidebarOpen(true)}
          canExport={messages.length > 0 && !isStreaming}
          onExportReport={handleExportReport}
        />
        {mode === 'search' ? (
          <SearchView
            documents={documents}
            category={category}
            onOpenSource={handleOpenSource}
          />
        ) : (
          <ChatView
            messages={messages}
            isStreaming={isStreaming}
            onSend={handleSend}
            onStop={stop}
            documents={documents}
            onOpenSource={handleOpenSource}
            onFeedback={handleMessageFeedback}
            onFollowup={handleFollowup}
            onEditMessage={handleEditMessage}
            mode={mode}
          />
        )}
      </main>

      <DocumentsPanel
        open={docsOpen}
        documents={documents}
        categories={categories}
        onUploaded={refreshDocs}
        onDeleted={refreshDocs}
        onOpenSource={handleOpenSource}
        onClose={() => setDocsOpen(false)}
        onOpenAbout={() => setAboutOpen(true)}
      />

      {(sidebarOpen || docsOpen) && (
        <div
          className="drawer-backdrop"
          onClick={() => {
            setSidebarOpen(false)
            setDocsOpen(false)
          }}
        />
      )}

      <DocumentViewer source={viewerSource} onClose={() => setViewerSource(null)} />

      <AboutUsModal open={aboutOpen} onClose={() => setAboutOpen(false)} />

      {providerError && (
        <ProviderErrorModal
          message={providerError}
          onClose={() => setProviderError(null)}
        />
      )}
    </div>
  )
}