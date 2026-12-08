import { Filters } from './Filters'
import { IconDoc, IconDownload, IconMenu } from '../lib/icons'
import { useI18n } from '../lib/i18n'
import type { ChatMode, ModelInfo } from '../lib/types'

interface Props {
  models: ModelInfo[]
  model: string
  onModelChange: (id: string) => void
  categories: string[]
  category: string
  onCategoryChange: (c: string) => void
  mode: ChatMode
  onModeChange: (mode: ChatMode) => void
  docsOpen: boolean
  onToggleDocs: () => void
  readyDocs: number
  onMenu: () => void
  canExport?: boolean
  onExportReport?: () => void
}

export function TopBar({
  models,
  model,
  onModelChange,
  categories,
  category,
  onCategoryChange,
  mode,
  onModeChange,
  docsOpen,
  onToggleDocs,
  readyDocs,
  onMenu,
  canExport,
  onExportReport,
}: Props) {
  const { t } = useI18n()
  return (
    <header className="topbar">
      <button className="menu-btn" onClick={onMenu} title={t('menuTitle')}>
        <IconMenu width={18} height={18} />
      </button>

      <div className="topbar-left">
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

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto' }}>
        {canExport && onExportReport && (
          <button
            className="docs-toggle"
            onClick={onExportReport}
            title="Download Markdown Audit Report"
          >
            <IconDownload width={15} height={15} />
            Export Report
          </button>
        )}

        {!docsOpen && (
          <button
            className="docs-toggle"
            onClick={onToggleDocs}
            title={t('documents')}
          >
            <IconDoc width={16} height={16} />
            {t('documents')}
            <span className="docs-count">{readyDocs}</span>
          </button>
        )}
      </div>
    </header>
  )
}