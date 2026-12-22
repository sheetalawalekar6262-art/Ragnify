import { useCallback, useEffect, useRef, useState } from 'react'
import { AnalyticsEvent, trackEvent } from '../lib/analytics'
import { api } from '../lib/api'
import { IconExternal } from '../lib/icons'
import { useI18n } from '../lib/i18n'
import type { Source } from '../lib/types'
import 'pdfjs-dist/web/pdf_viewer.css'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
interface Props {
  source: Source | null
  onClose: () => void
}

const XLSX_PREVIEW_MAX_ROWS = 500

function fileExt(filename: string) {
  return filename.split('.').pop()?.toLowerCase() ?? ''
}

function viewerMode(ext: string): 'pdf' | 'docx' | 'xlsx' | 'fallback' {
  if (ext === 'pdf') return 'pdf'
  if (ext === 'docx') return 'docx'
  if (ext === 'xlsx' || ext === 'xls') return 'xlsx'
  return 'fallback'
}

function viewerParams(source: Source) {
  const ext = fileExt(source.filename)
  return {
    filename: source.filename,
    format: ext || 'unknown',
    mode: viewerMode(ext),
    ...(source.page != null ? { page: source.page } : {}),
  }
}

function highlightDocxSnippet(container: HTMLElement, snippet: string) {
  const clean = snippet.replace(/…$/, '').replace(/\s+/g, ' ').trim()
  if (!clean) return
  const needles = [
    clean.slice(0, 80).toLowerCase(),
    clean.slice(0, 45).toLowerCase(),
    clean.split(/[.!?]/)[0]?.trim().slice(0, 45).toLowerCase() || '',
  ].filter((n) => n.length >= 12)

  if (!needles.length) return

  const blocks = Array.from(container.querySelectorAll('p, li, td, h1, h2, h3, h4, span'))
  for (const needle of needles) {
    const match = blocks.find((el) =>
      (el.textContent || '').replace(/\s+/g, ' ').toLowerCase().includes(needle),
    ) as HTMLElement | undefined

    if (match) {
      match.style.backgroundColor = '#fef08a'
      match.style.color = '#111827'
      match.style.borderRadius = '4px'
      match.style.padding = '2px 4px'
      match.style.boxShadow = '0 0 0 2px #facc15'
      match.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
  }
}

function DocxPreview({
  fileUrl,
  snippet,
  trackParams,
}: {
  fileUrl: string
  snippet?: string
  trackParams: ReturnType<typeof viewerParams>
}) {
  const { t } = useI18n()
  const containerRef = useRef<HTMLDivElement>(null)
  const trackParamsRef = useRef(trackParams)
  trackParamsRef.current = trackParams
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    let cancelled = false
    setStatus('loading')
    el.innerHTML = ''

    ;(async () => {
      try {
        const [{ renderAsync }, res] = await Promise.all([
          import('docx-preview'),
          fetch(fileUrl),
        ])
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const buffer = await res.arrayBuffer()
        if (cancelled) return
        await renderAsync(buffer, el, undefined, {
          className: 'docx',
          inWrapper: true,
          ignoreWidth: false,
          ignoreHeight: false,
          breakPages: true,
          renderHeaders: true,
          renderFooters: true,
        })
        if (!cancelled) {
          setStatus('ready')
          if (snippet) {
            requestAnimationFrame(() => highlightDocxSnippet(el, snippet))
          }
        }
      } catch (e) {
        if (!cancelled) {
          setStatus('error')
          trackEvent(AnalyticsEvent.VIEWER_ERROR, {
            ...trackParamsRef.current,
            message: (e instanceof Error ? e.message : 'preview_failed').slice(0, 120),
          })
        }
      }
    })()

    return () => {
      cancelled = true
      el.innerHTML = ''
    }
  }, [fileUrl, snippet])

  return (
    <div className="viewer-docx-wrap">
      {status === 'loading' && <p className="viewer-status">{t('viewerDocxLoading')}</p>}
      {status === 'error' && <p className="viewer-status">{t('viewerDocxError')}</p>}
      <div
        ref={containerRef}
        className={`viewer-docx ${status === 'ready' ? 'ready' : ''}`}
      />
    </div>
  )
}

type SheetPreview = {
  name: string
  rows: string[][]
  truncated: boolean
  totalRows: number
}

function XlsxPreview({
  fileUrl,
  snippet,
  trackParams,
}: {
  fileUrl: string
  snippet?: string
  trackParams: ReturnType<typeof viewerParams>
}) {
  const { t } = useI18n()
  const trackParamsRef = useRef(trackParams)
  trackParamsRef.current = trackParams
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [sheets, setSheets] = useState<SheetPreview[]>([])
  const [active, setActive] = useState(0)
  const highlightedRowRef = useRef<HTMLTableRowElement | null>(null)

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    setSheets([])
    setActive(0)

    ;(async () => {
      try {
        const [XLSX, res] = await Promise.all([import('xlsx'), fetch(fileUrl)])
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const buffer = await res.arrayBuffer()
        if (cancelled) return

        const wb = XLSX.read(buffer, { type: 'array' })
        const parsed: SheetPreview[] = wb.SheetNames.map((name) => {
          const ws = wb.Sheets[name]
          const all = XLSX.utils.sheet_to_json<(string | number | boolean | null)[]>(ws, {
            header: 1,
            defval: '',
            raw: false,
          })
          const rows = all.map((row) =>
            (Array.isArray(row) ? row : []).map((cell) =>
              cell == null || cell === '' ? '' : String(cell),
            ),
          )
          return {
            name,
            rows: rows.slice(0, XLSX_PREVIEW_MAX_ROWS),
            truncated: rows.length > XLSX_PREVIEW_MAX_ROWS,
            totalRows: rows.length,
          }
        })

        if (!cancelled) {
          setSheets(parsed)
          setStatus('ready')
        }
      } catch (e) {
        if (!cancelled) {
          setStatus('error')
          trackEvent(AnalyticsEvent.VIEWER_ERROR, {
            ...trackParamsRef.current,
            message: (e instanceof Error ? e.message : 'preview_failed').slice(0, 120),
          })
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [fileUrl])

  useEffect(() => {
    if (status === 'ready' && highlightedRowRef.current) {
      highlightedRowRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [status, active])

  const sheet = sheets[active]
  const cleanNeedle = (snippet || '').replace(/…$/, '').replace(/\s+/g, ' ').trim().slice(0, 40).toLowerCase()
  let foundMatch = false

  return (
    <div className="viewer-xlsx">
      {status === 'loading' && <p className="viewer-status">{t('viewerXlsxLoading')}</p>}
      {status === 'error' && <p className="viewer-status">{t('viewerXlsxError')}</p>}

      {status === 'ready' && sheet && (
        <>
          <div className="viewer-xlsx-scroll">
            {sheet.rows.length === 0 ? (
              <p className="viewer-status">{t('viewerXlsxEmpty')}</p>
            ) : (
              <table className="viewer-xlsx-table">
                <tbody>
                  {sheet.rows.map((row, ri) => {
                    const rowText = row.join(' ').replace(/\s+/g, ' ').toLowerCase()
                    const isMatch = !foundMatch && cleanNeedle.length >= 6 && rowText.includes(cleanNeedle)
                    if (isMatch) foundMatch = true
                    return (
                      <tr
                        key={ri}
                        ref={isMatch ? highlightedRowRef : undefined}
                        className={ri === 0 ? 'head' : undefined}
                        style={
                          isMatch
                            ? { backgroundColor: '#fef08a', color: '#111827', outline: '2px solid #facc15' }
                            : undefined
                        }
                      >
                        <th className="row-num" scope="row">
                          {ri + 1}
                        </th>
                        {row.map((cell, ci) => (
                          <td key={ci}>{cell}</td>
                        ))}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
            {sheet.truncated && (
              <p className="viewer-xlsx-note">
                {t('viewerXlsxTruncated', {
                  shown: XLSX_PREVIEW_MAX_ROWS,
                  total: sheet.totalRows,
                })}
              </p>
            )}
          </div>

          {sheets.length > 1 && (
            <div className="viewer-xlsx-tabs" role="tablist">
              {sheets.map((s, i) => (
                <button
                  key={s.name}
                  type="button"
                  role="tab"
                  aria-selected={i === active}
                  className={`viewer-xlsx-tab ${i === active ? 'active' : ''}`}
                  onClick={() => setActive(i)}
                >
                  {s.name}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
function highlightPdfTextLayer(textLayerEl: HTMLElement, snippet: string) {
  const clean = snippet.replace(/…$/, '').replace(/\s+/g, ' ').trim().toLowerCase()
  if (!clean) return

  const needles = [
    clean.slice(0, 90),
    clean.slice(0, 50),
    clean.split(/[.!?]/)[0]?.trim().slice(0, 45) || '',
  ].filter((n) => n.length >= 10)

  const spans = Array.from(textLayerEl.querySelectorAll('span')) as HTMLElement[]
  if (!spans.length) return

  let fullText = ''
  const ranges: { el: HTMLElement; start: number; end: number }[] = []
  for (const span of spans) {
    const txt = (span.textContent || '').replace(/\s+/g, ' ')
    if (!txt) continue
    const start = fullText.length
    fullText += (fullText ? ' ' : '') + txt
    ranges.push({ el: span, start, end: fullText.length })
  }

  const normalizedFull = fullText.toLowerCase()
  for (const needle of needles) {
    const idx = normalizedFull.indexOf(needle)
    if (idx === -1) continue

    const matchEnd = idx + needle.length
    let firstHighlighted: HTMLElement | null = null

    for (const r of ranges) {
      if (r.end >= idx && r.start <= matchEnd) {
        r.el.style.backgroundColor = 'rgba(254, 240, 138, 0.85)'
        r.el.style.borderRadius = '3px'
        r.el.style.boxShadow = '0 0 0 2px #facc15'
        if (!firstHighlighted) firstHighlighted = r.el
      }
    }

    if (firstHighlighted) {
      firstHighlighted.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
  }
}

// @ts-ignore unused legacy helper
function PdfPreview({
  fileUrl,
  initialPage,
  snippet,
  trackParams,
}: {
  fileUrl: string
  initialPage?: number | null
  snippet?: string
  trackParams: ReturnType<typeof viewerParams>
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const textLayerRef = useRef<HTMLDivElement>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const trackParamsRef = useRef(trackParams)
  trackParamsRef.current = trackParams

  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [pageNum, setPageNum] = useState<number>(initialPage && initialPage >= 1 ? initialPage : 1)
  const [numPages, setNumPages] = useState<number>(0)

  useEffect(() => {
    setPageNum(initialPage && initialPage >= 1 ? initialPage : 1)
  }, [fileUrl, initialPage])

  useEffect(() => {
    let cancelled = false
    setStatus('loading')

    ;(async () => {
      try {
        const pdfjs = await import('pdfjs-dist')
        pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

        const pdf = await pdfjs.getDocument({ url: fileUrl }).promise
        if (cancelled) return

        setNumPages(pdf.numPages)
        const safePage = Math.min(Math.max(1, pageNum), pdf.numPages)
        if (safePage !== pageNum) {
          setPageNum(safePage)
          return
        }

        const page = await pdf.getPage(safePage)
        if (cancelled) return

        const viewport = page.getViewport({ scale: 1.35 })
        const canvas = canvasRef.current
        const textLayerDiv = textLayerRef.current
        const wrapper = wrapperRef.current
        if (!canvas || !textLayerDiv || !wrapper) return

        wrapper.style.width = `${viewport.width}px`
        wrapper.style.height = `${viewport.height}px`
        canvas.width = viewport.width
        canvas.height = viewport.height

        const ctx = canvas.getContext('2d')!
        await page.render({ canvasContext: ctx, viewport, canvas }).promise
        if (cancelled) return

        textLayerDiv.innerHTML = ''
        const textContent = await page.getTextContent()
        const textLayer = new pdfjs.TextLayer({
          textContentSource: textContent,
          container: textLayerDiv,
          viewport,
        })
        await textLayer.render()
        if (cancelled) return

        setStatus('ready')
        if (snippet && safePage === (initialPage || 1)) {
          requestAnimationFrame(() => highlightPdfTextLayer(textLayerDiv, snippet))
        }
      } catch (e) {
        if (!cancelled) {
          setStatus('error')
          trackEvent(AnalyticsEvent.VIEWER_ERROR, {
            ...trackParamsRef.current,
            message: (e instanceof Error ? e.message : 'pdf_preview_failed').slice(0, 120),
          })
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [fileUrl, pageNum, initialPage, snippet])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: '#f3f4f6' }}>
      {numPages > 1 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
            padding: '8px',
            background: '#ffffff',
            borderBottom: '1px solid #e5e7eb',
            fontSize: '13px',
          }}
        >
          <button
            type="button"
            disabled={pageNum <= 1}
            onClick={() => setPageNum((p) => Math.max(1, p - 1))}
          >
            Prev
          </button>
          <span>
            Page {pageNum} of {numPages}
          </span>
          <button
            type="button"
            disabled={pageNum >= numPages}
            onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
          >
            Next
          </button>
        </div>
      )}

      <div style={{ flex: 1, overflow: 'auto', padding: '16px' }}>
        {status === 'loading' && <p className="viewer-status">Loading PDF...</p>}
        {status === 'error' && <p className="viewer-status">Unable to preview PDF.</p>}
        <div
          ref={wrapperRef}
          style={{
            position: 'relative',
            margin: '0 auto',
            boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
            background: '#fff',
            display: status === 'error' ? 'none' : 'block',
          }}
        >
          <canvas ref={canvasRef} style={{ display: 'block' }} />
          <div
            ref={textLayerRef}
            className="textLayer"
            style={{ position: 'absolute', inset: 0 }}
          />
        </div>
      </div>
    </div>
  )
}
export function DocumentViewer({ source, onClose }: Props) {
  const { t } = useI18n()

  const closeViewer = useCallback(() => {
    if (source) {
      trackEvent(AnalyticsEvent.VIEWER_CLOSE, viewerParams(source))
    }
    onClose()
  }, [source, onClose])

  useEffect(() => {
    if (!source) return
    trackEvent(AnalyticsEvent.VIEWER_OPEN, viewerParams(source))
  }, [source])

  useEffect(() => {
    if (!source) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeViewer()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [source, closeViewer])

  if (!source) return null

  const ext = fileExt(source.filename)
  const mode = viewerMode(ext)
  const fileUrl = api.documentFileUrl(source.document_id)
  const cleanTextFragment = (source.snippet || '')
    .replace(/…$/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 70)
  const textHighlight = cleanTextFragment ? `#:~:text=${encodeURIComponent(cleanTextFragment)}` : ''
  const pdfUrl = source.page
    ? `${fileUrl}#page=${source.page}&view=FitH${cleanTextFragment ? `&search=${encodeURIComponent(cleanTextFragment.slice(0, 40))}` : ''}`
    : `${fileUrl}${textHighlight}`
  const params = viewerParams(source)

  return (
    <div className="viewer-overlay" onClick={closeViewer}>
      <div className="viewer" onClick={(e) => e.stopPropagation()}>
        <div className="viewer-head">
          <div className="viewer-title">
            <strong>{source.filename}</strong>
            {source.page != null && (
              <span className="viewer-page">{t('page', { n: source.page })}</span>
            )}
          </div>
          <div className="viewer-actions">
            <a
              className="viewer-open"
              href={mode === 'pdf' ? pdfUrl : fileUrl}
              target="_blank"
              rel="noreferrer"
              onClick={() => trackEvent(AnalyticsEvent.VIEWER_NEW_TAB, params)}
            >
              <IconExternal width={15} height={15} /> {t('viewerNewTab')}
            </a>
            <button
              className="viewer-close"
              onClick={closeViewer}
              title={t('viewerClose')}
            >
              ✕
            </button>
          </div>
        </div>

        {source.snippet && (
          <div
            style={{
              padding: '10px 16px',
              background: '#fef9c3',
              color: '#713f12',
              borderBottom: '1px solid #fde047',
              fontSize: '13px',
              lineHeight: 1.45,
            }}
          >
            <strong style={{ display: 'block', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '2px' }}>
              Matched Evidence Snippet
            </strong>
            “{source.snippet}”
          </div>
        )}

        <div className="viewer-body">
          {mode === 'pdf' ? (
            <iframe className="viewer-frame" src={pdfUrl} title={source.filename} />
          ) : mode === 'docx' ? (
            <DocxPreview fileUrl={fileUrl} snippet={source.snippet} trackParams={params} />
          ) : mode === 'xlsx' ? (
            <XlsxPreview fileUrl={fileUrl} snippet={source.snippet} trackParams={params} />
          ) : (
            <div className="viewer-fallback">
              <p>
                {t('viewerPreviewUnsupported')}
                {source.page != null && <> {t('viewerFromPage', { n: source.page })}</>}
              </p>
              <blockquote className="viewer-snippet">{source.snippet}</blockquote>
              <a
                className="viewer-download"
                href={mode === 'pdf' ? pdfUrl : fileUrl}
                target="_blank"
                rel="noreferrer"
                onClick={() => trackEvent(AnalyticsEvent.VIEWER_DOWNLOAD, params)}
              >
                {t('viewerDownload')}
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}