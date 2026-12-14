// import { useRef, useState } from 'react'
// import { IconDoc, IconDownload, IconEye, IconTrash, IconUpload } from '../lib/icons'
// import { AnalyticsEvent, trackEvent } from '../lib/analytics'
// import { useSwipeDismiss } from '../hooks/useSwipeDismiss'
// import { api } from '../lib/api'
// import { useI18n } from '../lib/i18n'
// import type { DocumentItem, Source } from '../lib/types'

// interface Props {
//   documents: DocumentItem[]
//   categories: string[]
//   onUploaded: () => void
//   onDeleted: () => void
//   onOpenSource: (source: Source) => void
//   onClose: () => void
// }

// function formatSize(bytes: number) {
//   if (bytes < 1024) return `${bytes} B`
//   if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
//   return `${(bytes / 1024 / 1024).toFixed(1)} MB`
// }

// function fileExt(name: string) {
//   return name.split('.').pop()?.toUpperCase() ?? 'DOC'
// }

// export function DocumentsPanel({
//   documents,
//   onUploaded,
//   onDeleted,
//   onOpenSource,
//   onClose,
// }: Props) {
//   const { t, lang } = useI18n()
//   const [uploading, setUploading] = useState(false)
//   const [demoLoading, setDemoLoading] = useState(false)
//   const [dragOver, setDragOver] = useState(false)
//   const [error, setError] = useState<string | null>(null)
//   const [confirmTarget, setConfirmTarget] = useState<{ id: string; filename: string } | null>(null)
//   const [deleting, setDeleting] = useState(false)
//   const inputRef = useRef<HTMLInputElement>(null)

//   const loadDemo = async () => {
//     if (demoLoading) return
//     setError(null)
//     setDemoLoading(true)
//     try {
//       await api.loadDemoDocuments()
//       trackEvent(AnalyticsEvent.DEMO_DOCS_LOAD)
//       onUploaded()
//     } catch (e) {
//       const message = e instanceof Error ? e.message : t('uploadError')
//       trackEvent(AnalyticsEvent.DEMO_DOCS_LOAD_ERROR, {
//         message: message.slice(0, 120),
//       })
//       setError(message)
//     } finally {
//       setDemoLoading(false)
//     }
//   }

//   const upload = async (files: FileList | File[]) => {
//     setError(null)
//     setUploading(true)
//     const list = Array.from(files)
//     const cat = 'General'
//     try {
//       for (const file of list) {
//         await api.uploadDocument(file, cat)
//       }
//       trackEvent(AnalyticsEvent.DOCUMENT_UPLOAD, {
//         category: cat,
//         count: list.length,
//       })
//       onUploaded()
//     } catch (e) {
//       const message = e instanceof Error ? e.message : t('uploadError')
//       trackEvent(AnalyticsEvent.DOCUMENT_UPLOAD_ERROR, {
//         category: cat,
//         count: list.length,
//         message: message.slice(0, 120),
//       })
//       setError(message)
//     } finally {
//       setUploading(false)
//     }
//   }

//   const confirmDelete = async () => {
//     if (!confirmTarget || deleting) return
//     const { id, filename } = confirmTarget
//     setDeleting(true)
//     setError(null)
//     try {
//       await api.deleteDocument(id)
//       trackEvent(AnalyticsEvent.DOCUMENT_DELETE, { filename })
//       setConfirmTarget(null)
//       onDeleted()
//     } catch (e) {
//       const message = e instanceof Error ? e.message : t('uploadError')
//       trackEvent(AnalyticsEvent.DOCUMENT_DELETE_ERROR, {
//         filename,
//         message: message.slice(0, 120),
//       })
//       setError(message)
//       setConfirmTarget(null)
//     } finally {
//       setDeleting(false)
//     }
//   }

//   const DEMO_PAIR_ORDER = ['user_guide', 'remote_work_policy', 'pricing']
//   const pairSlot = (d: DocumentItem) => {
//     const i = d.pair_key ? DEMO_PAIR_ORDER.indexOf(d.pair_key) : -1
//     return i === -1 ? DEMO_PAIR_ORDER.length : i
//   }
//   const visible = documents
//     .filter((d) => !d.pair_key || !d.lang || d.lang === lang)
//     .sort((a, b) => {
//       const delta = pairSlot(a) - pairSlot(b)
//       if (delta !== 0) return delta
//       return b.created_at.localeCompare(a.created_at)
//     })
//   const visibleReady = visible.filter((d) => d.status === 'ready').length
//   const swipe = useSwipeDismiss(onClose, 'right')

//   return (
//     <aside
//       className={`docs-panel ${swipe.swiping ? 'swiping' : ''}`}
//       style={swipe.style}
//       {...swipe.handlers}
//     >
//       <div className="docs-head">
//         <h2>
//           <IconDoc width={18} height={18} />
//           {t('documents')}
//           <span className="docs-count">{visibleReady}</span>
//         </h2>
//         <button className="docs-close" onClick={onClose} title={t('hidePanel')}>✕</button>
//       </div>

//       <div className="docs-upload">
//         <div
//           className={`dropzone ${dragOver ? 'over' : ''}`}
//           onClick={() => inputRef.current?.click()}
//           onDragOver={(e) => {
//             e.preventDefault()
//             setDragOver(true)
//           }}
//           onDragLeave={() => setDragOver(false)}
//           onDrop={(e) => {
//             e.preventDefault()
//             setDragOver(false)
//             if (e.dataTransfer.files.length) upload(e.dataTransfer.files)
//           }}
//         >
//           <IconUpload width={22} height={22} />
//           <span className="dropzone-title">
//             {uploading ? t('dropzoneUploading') : t('dropzoneIdle')}
//           </span>
//           <span className="dropzone-sub">{t('dropzoneSub')}</span>
//           <input
//             ref={inputRef}
//             type="file"
//             multiple
//             accept=".pdf,.docx,.doc,.xlsx,.xls"
//             hidden
//             onChange={(e) => {
//               if (e.target.files?.length) upload(e.target.files)
//               e.target.value = ''
//             }}
//           />
//         </div>
//         {error && <p className="docs-error">{error}</p>}
//       </div>

//       <div className="docs-list">
//         {documents.length === 0 && (
//           <div className="docs-empty-block">
//             <p className="docs-empty">{t('docsEmpty')}</p>
//             <button
//               className="btn btn-ghost demo-load-btn"
//               onClick={loadDemo}
//               disabled={demoLoading}
//             >
//               {demoLoading ? '…' : t('demoDocsBtn')}
//             </button>
//           </div>
//         )}
//         {documents.length > 0 && visible.length === 0 && (
//           <p className="docs-empty">{t('docsEmptyLang')}</p>
//         )}
//         {visible.map((d) => (
//           <div key={d.id} className="doc-item">
//             <div className={`doc-ext ext-${fileExt(d.filename).toLowerCase()}`}>
//               {fileExt(d.filename)}
//             </div>
//             <div className="doc-info">
//               <button
//                 className="doc-name clickable"
//                 title={t('docOpen')}
//                 onClick={() =>
//                   onOpenSource({
//                     document_id: d.id,
//                     filename: d.filename,
//                     page: null,
//                     snippet: '',
//                     score: null,
//                     chunk_index: null,
//                   })
//                 }
//               >
//                 {d.filename}
//               </button>
//               <div className="doc-meta">
//                 <span>{formatSize(d.size_bytes)}</span>
//                 {d.status === 'ready' && (
//                   <span>{t('docStats', { pages: d.page_count, chunks: d.chunk_count })}</span>
//                 )}
//               </div>
//               {d.status === 'processing' && (
//                 <div className="doc-status processing">
//                   <span className="spinner" /> {t('indexing')}
//                 </div>
//               )}
//               {d.status === 'error' && (
//                 <div className="doc-status error" title={d.error ?? ''}>
//                   {t('errorPrefix')}: {d.error}
//                 </div>
//               )}
//             </div>
//             <div className="doc-actions">
//               {d.status === 'ready' && (
//                 <button
//                   className="doc-action"
//                   title={t('docOpen')}
//                   onClick={() =>
//                     onOpenSource({
//                       document_id: d.id,
//                       filename: d.filename,
//                       page: null,
//                       snippet: '',
//                       score: null,
//                       chunk_index: null,
//                     })
//                   }
//                 >
//                   <IconEye width={16} height={16} />
//                 </button>
//               )}
//               {d.status === 'ready' && (
//                 <a
//                   className="doc-action"
//                   href={api.documentFileUrl(d.id)}
//                   download={d.filename}
//                   title={t('docDownload')}
//                   onClick={() => trackEvent(AnalyticsEvent.DOCUMENT_DOWNLOAD, { filename: d.filename })}
//                 >
//                   <IconDownload width={16} height={16} />
//                 </a>
//               )}
//               <button
//                 className="doc-del"
//                 onClick={() => setConfirmTarget({ id: d.id, filename: d.filename })}
//                 title={t('deleteDoc')}
//               >
//                 <IconTrash width={16} height={16} />
//               </button>
//             </div>
//           </div>
//         ))}
//       </div>

//       {confirmTarget && (() => {
//         const isDark = document.documentElement.dataset.theme === 'dark'
//         return (
//           <div
//             style={{
//               position: 'fixed',
//               inset: 0,
//               background: isDark ? 'rgba(0, 0, 0, 0.6)' : 'rgba(15, 23, 42, 0.4)',
//               display: 'flex',
//               alignItems: 'center',
//               justifyContent: 'center',
//               zIndex: 1000,
//               padding: '16px',
//             }}
//             onClick={() => !deleting && setConfirmTarget(null)}
//           >
//             <div
//               style={{
//                 background: isDark ? '#1e1e24' : '#ffffff',
//                 color: isDark ? '#f4f4f6' : '#111827',
//                 border: isDark ? '1px solid rgba(255,255,255,0.12)' : '1px solid #e5e7eb',
//                 borderRadius: '12px',
//                 padding: '20px',
//                 maxWidth: '400px',
//                 width: '100%',
//                 boxShadow: isDark
//                   ? '0 12px 32px rgba(0, 0, 0, 0.45)'
//                   : '0 12px 32px rgba(15, 23, 42, 0.14)',
//               }}
//               onClick={(e) => e.stopPropagation()}
//             >
//               <h3 style={{ margin: '0 0 8px', fontSize: '16px', fontWeight: 600 }}>
//                 Delete document?
//               </h3>
//               <p style={{ margin: '0 0 18px', fontSize: '14px', lineHeight: 1.5, opacity: 0.85 }}>
//                 Are you sure you want to delete <strong>“{confirmTarget.filename}”</strong>? This action cannot be undone.
//               </p>
//               <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
//                 <button
//                   type="button"
//                   disabled={deleting}
//                   onClick={() => setConfirmTarget(null)}
//                   style={{
//                     padding: '8px 14px',
//                     borderRadius: '8px',
//                     border: isDark ? '1px solid rgba(255,255,255,0.18)' : '1px solid #d1d5db',
//                     background: isDark ? 'transparent' : '#f9fafb',
//                     color: 'inherit',
//                     cursor: deleting ? 'not-allowed' : 'pointer',
//                     fontSize: '13px',
//                     fontWeight: 500,
//                   }}
//                 >
//                   No, Cancel
//                 </button>
//                 <button
//                   type="button"
//                   disabled={deleting}
//                   onClick={confirmDelete}
//                   style={{
//                     padding: '8px 14px',
//                     borderRadius: '8px',
//                     border: 'none',
//                     background: '#dc2626',
//                     color: '#ffffff',
//                     cursor: deleting ? 'not-allowed' : 'pointer',
//                     fontSize: '13px',
//                     fontWeight: 600,
//                   }}
//                 >
//                   {deleting ? 'Deleting…' : 'Yes, Delete'}
//                 </button>
//               </div>
//             </div>
//           </div>
//         )
//       })()}
//     </aside>
//   )
// }
import { useRef, useState } from 'react'
import { IconDoc, IconDownload, IconEye, IconTrash, IconUpload } from '../lib/icons'
import { AnalyticsEvent, trackEvent } from '../lib/analytics'
import { useSwipeDismiss } from '../hooks/useSwipeDismiss'
import { api } from '../lib/api'
import { useI18n } from '../lib/i18n'
import type { DocumentItem, Source } from '../lib/types'

interface Props {
  open: boolean
  documents: DocumentItem[]
  categories: string[]
  onUploaded: () => void
  onDeleted: () => void
  onOpenSource: (source: Source) => void
  onClose: () => void
  onOpenAbout: () => void
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function fileExt(name: string) {
  return name.split('.').pop()?.toUpperCase() ?? 'DOC'
}

export function DocumentsPanel({
  open,
  documents,
  onUploaded,
  onDeleted,
  onOpenSource,
  onClose,
  onOpenAbout,
}: Props) {
  const { t, lang } = useI18n()
  const [uploading, setUploading] = useState(false)
  const [demoLoading, setDemoLoading] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmTarget, setConfirmTarget] = useState<{ id: string; filename: string } | null>(null)
  const [deleting, setDeleting] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const loadDemo = async () => {
    if (demoLoading) return
    setError(null)
    setDemoLoading(true)
    try {
      await api.loadDemoDocuments()
      trackEvent(AnalyticsEvent.DEMO_DOCS_LOAD)
      onUploaded()
    } catch (e) {
      const message = e instanceof Error ? e.message : t('uploadError')
      trackEvent(AnalyticsEvent.DEMO_DOCS_LOAD_ERROR, {
        message: message.slice(0, 120),
      })
      setError(message)
    } finally {
      setDemoLoading(false)
    }
  }

  const upload = async (files: FileList | File[]) => {
    setError(null)
    setUploading(true)
    const list = Array.from(files)
    const cat = 'General'
    try {
      for (const file of list) {
        await api.uploadDocument(file, cat)
      }
      trackEvent(AnalyticsEvent.DOCUMENT_UPLOAD, {
        category: cat,
        count: list.length,
      })
      onUploaded()
    } catch (e) {
      const message = e instanceof Error ? e.message : t('uploadError')
      trackEvent(AnalyticsEvent.DOCUMENT_UPLOAD_ERROR, {
        category: cat,
        count: list.length,
        message: message.slice(0, 120),
      })
      setError(message)
    } finally {
      setUploading(false)
    }
  }

  const confirmDelete = async () => {
    if (!confirmTarget || deleting) return
    const { id, filename } = confirmTarget
    setDeleting(true)
    setError(null)
    try {
      await api.deleteDocument(id)
      trackEvent(AnalyticsEvent.DOCUMENT_DELETE, { filename })
      setConfirmTarget(null)
      onDeleted()
    } catch (e) {
      const message = e instanceof Error ? e.message : t('uploadError')
      trackEvent(AnalyticsEvent.DOCUMENT_DELETE_ERROR, {
        filename,
        message: message.slice(0, 120),
      })
      setError(message)
      setConfirmTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  const DEMO_PAIR_ORDER = ['user_guide', 'remote_work_policy', 'pricing']
  const pairSlot = (d: DocumentItem) => {
    const i = d.pair_key ? DEMO_PAIR_ORDER.indexOf(d.pair_key) : -1
    return i === -1 ? DEMO_PAIR_ORDER.length : i
  }
  const visible = documents
    .filter((d) => !d.pair_key || !d.lang || d.lang === lang)
    .sort((a, b) => {
      const delta = pairSlot(a) - pairSlot(b)
      if (delta !== 0) return delta
      return b.created_at.localeCompare(a.created_at)
    })
  const visibleReady = visible.filter((d) => d.status === 'ready').length
  const swipe = useSwipeDismiss(onClose, 'right')

  return (
    <aside
      className={`docs-panel ${open ? 'open' : 'collapsed'} ${swipe.swiping ? 'swiping' : ''}`}
      style={swipe.style}
      {...swipe.handlers}
    >
      <div className="docs-head">
        <h2>
          <IconDoc width={18} height={18} />
          {t('documents')}
          <span className="docs-count">{visibleReady}</span>
        </h2>
        <button className="docs-close" onClick={onClose} title={t('hidePanel')}>✕</button>
      </div>

      <div className="docs-upload">
        <div
          className={`dropzone ${dragOver ? 'over' : ''}`}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragOver(false)
            if (e.dataTransfer.files.length) upload(e.dataTransfer.files)
          }}
        >
          <IconUpload width={22} height={22} />
          <span className="dropzone-title">
            {uploading ? t('dropzoneUploading') : t('dropzoneIdle')}
          </span>
          <span className="dropzone-sub">{t('dropzoneSub')}</span>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".pdf,.docx,.doc,.xlsx,.xls"
            hidden
            onChange={(e) => {
              if (e.target.files?.length) upload(e.target.files)
              e.target.value = ''
            }}
          />
        </div>
        {error && <p className="docs-error">{error}</p>}
      </div>

      <div className="docs-list">
        {documents.length === 0 && (
          <div className="docs-empty-block">
            <p className="docs-empty">{t('docsEmpty')}</p>
            <button
              className="btn btn-ghost demo-load-btn"
              onClick={loadDemo}
              disabled={demoLoading}
            >
              {demoLoading ? '…' : t('demoDocsBtn')}
            </button>
          </div>
        )}
        {documents.length > 0 && visible.length === 0 && (
          <p className="docs-empty">{t('docsEmptyLang')}</p>
        )}
        {visible.map((d) => (
          <div key={d.id} className="doc-item">
            <div className={`doc-ext ext-${fileExt(d.filename).toLowerCase()}`}>
              {fileExt(d.filename)}
            </div>
            <div className="doc-info">
              <button
                className="doc-name clickable"
                title={t('docOpen')}
                onClick={() =>
                  onOpenSource({
                    document_id: d.id,
                    filename: d.filename,
                    page: null,
                    snippet: '',
                    score: null,
                    chunk_index: null,
                  })
                }
              >
                {d.filename}
              </button>
              <div className="doc-meta">
                <span>{formatSize(d.size_bytes)}</span>
                {d.status === 'ready' && (
                  <span>{t('docStats', { pages: d.page_count, chunks: d.chunk_count })}</span>
                )}
              </div>
              {d.status === 'processing' && (
                <div className="doc-status processing">
                  <span className="spinner" /> {t('indexing')}
                </div>
              )}
              {d.status === 'error' && (
                <div className="doc-status error" title={d.error ?? ''}>
                  {t('errorPrefix')}: {d.error}
                </div>
              )}
            </div>
            <div className="doc-actions">
              {d.status === 'ready' && (
                <button
                  className="doc-action"
                  title={t('docOpen')}
                  onClick={() =>
                    onOpenSource({
                      document_id: d.id,
                      filename: d.filename,
                      page: null,
                      snippet: '',
                      score: null,
                      chunk_index: null,
                    })
                  }
                >
                  <IconEye width={16} height={16} />
                </button>
              )}
              {d.status === 'ready' && (
                <a
                  className="doc-action"
                  href={api.documentFileUrl(d.id)}
                  download={d.filename}
                  title={t('docDownload')}
                  onClick={() => trackEvent(AnalyticsEvent.DOCUMENT_DOWNLOAD, { filename: d.filename })}
                >
                  <IconDownload width={16} height={16} />
                </a>
              )}
              <button
                className="doc-del"
                onClick={() => setConfirmTarget({ id: d.id, filename: d.filename })}
                title={t('deleteDoc')}
              >
                <IconTrash width={16} height={16} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {confirmTarget && (() => {
        const isDark = document.documentElement.dataset.theme === 'dark'
        return (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: isDark ? 'rgba(0, 0, 0, 0.6)' : 'rgba(15, 23, 42, 0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 1000,
              padding: '16px',
            }}
            onClick={() => !deleting && setConfirmTarget(null)}
          >
            <div
              style={{
                background: isDark ? '#1e1e24' : '#ffffff',
                color: isDark ? '#f4f4f6' : '#111827',
                border: isDark ? '1px solid rgba(255,255,255,0.12)' : '1px solid #e5e7eb',
                borderRadius: '12px',
                padding: '20px',
                maxWidth: '400px',
                width: '100%',
                boxShadow: isDark
                  ? '0 12px 32px rgba(0, 0, 0, 0.45)'
                  : '0 12px 32px rgba(15, 23, 42, 0.14)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <h3 style={{ margin: '0 0 8px', fontSize: '16px', fontWeight: 600 }}>
                Delete document?
              </h3>
              <p style={{ margin: '0 0 18px', fontSize: '14px', lineHeight: 1.5, opacity: 0.85 }}>
                Are you sure you want to delete <strong>“{confirmTarget.filename}”</strong>? This action cannot be undone.
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmTarget(null)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '8px',
                    border: isDark ? '1px solid rgba(255,255,255,0.18)' : '1px solid #d1d5db',
                    background: isDark ? 'transparent' : '#f9fafb',
                    color: 'inherit',
                    cursor: deleting ? 'not-allowed' : 'pointer',
                    fontSize: '13px',
                    fontWeight: 500,
                  }}
                >
                  No, Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={confirmDelete}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#dc2626',
                    color: '#ffffff',
                    cursor: deleting ? 'not-allowed' : 'pointer',
                    fontSize: '13px',
                    fontWeight: 600,
                  }}
                >
                  {deleting ? 'Deleting…' : 'Yes, Delete'}
                </button>
              </div>
            </div>
          </div>
        )
      })()}

      <div className="docs-footer">
        <button
          type="button"
          className="theme-toggle aboutus-footer-btn"
          onClick={onOpenAbout}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 16v-4M12 8h.01" />
          </svg>
          About Us
        </button>
      </div>
    </aside>
  )
}