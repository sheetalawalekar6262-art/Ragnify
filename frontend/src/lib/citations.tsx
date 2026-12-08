import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react'

const TOKEN_RE = /(\[\d+\]|https?:\/\/[^\s)<>\]"']+)/g

/**
 * Walk React children and turn `[1]` markers into citation buttons
 * and raw `http://` / `https://` URLs into direct external links.
 */
export function injectCitations(
  children: ReactNode,
  count: number,
  onCite: (index: number) => void,
  titleFor: (n: number) => string,
): ReactNode {
  return Children.map(children, (child) => {
    if (typeof child === 'string') {
      const parts = child.split(TOKEN_RE)
      return parts.map((part, i) => {
        const citeMatch = part.match(/^\[(\d+)\]$/)
        if (citeMatch) {
          const n = Number(citeMatch[1])
          if (n >= 1 && n <= count) {
            return (
              <button
                key={i}
                type="button"
                className="cite-ref"
                onClick={() => onCite(n - 1)}
                title={titleFor(n)}
              >
                {n}
              </button>
            )
          }
        }
        if (/^https?:\/\//i.test(part)) {
          const cleanUrl = part.replace(/[.,;:!?]+$/, '')
          const trailing = part.slice(cleanUrl.length)
          return (
            <span key={i}>
              <a
                href={cleanUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: '#2563eb', textDecoration: 'underline', wordBreak: 'break-all' }}
              >
                {cleanUrl}
              </a>
              {trailing}
            </span>
          )
        }
        return part
      })
    }
    if (isValidElement(child)) {
      if (child.type === 'a') return child
      const el = child as ReactElement<{ children?: ReactNode }>
      if (el.props?.children) {
        return cloneElement(
          el,
          undefined,
          injectCitations(el.props.children, count, onCite, titleFor),
        )
      }
    }
    return child
  })
}