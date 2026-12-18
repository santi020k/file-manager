'use client'

import { Icon, NativeSelect, PageHeader, SectionHeader } from '@santi020k/lumen-react'
import { Button } from '@santi020k/lumen-react/components/button'
import { Card } from '@santi020k/lumen-react/components/card'
import { Input } from '@santi020k/lumen-react/components/input'
import {
  ArrowDown,
  ArrowRight,
  ChevronRight,
  CloudOff,
  Download,
  Ellipsis,
  File,
  FileImage,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  LayoutGrid,
  List,
  Move,
  Pencil,
  RotateCcw,
  Search,
  Star,
  Trash2,
  Upload
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { type DragEvent, type ReactNode, useEffect, useRef, useState } from 'react'

import {
  type Command,
  canPreviewText,
  type Entry,
  entryPath,
  entryType,
  type FolderId,
  formatBytes,
  imageTypes,
  isVisible
} from '../lib/files'
import { changeWorkspace, readWorkspace } from '../lib/workspace'
import ArchiveNotice from './archive-notice'
import WorkspaceDialog, { type FileDialog } from './file-dialog'

const views = [
  { id: 'files', label: 'All files', icon: LayoutGrid },
  { id: 'starred', label: 'Starred', icon: Star },
  { id: 'trash', label: 'Trash', icon: Trash2 }
] as const

type View = (typeof views)[number]['id']
type SortKey = 'name' | 'type' | 'size' | 'updated'
const date = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' })
const labels: Record<SortKey, string> = { name: 'Name', type: 'Type', size: 'Size', updated: 'Modified' }

function itemIcon(entry: Entry) {
  if (entry.kind === 'folder') return { Icon: Folder, tone: 'folder' }
  if (imageTypes.has(entry.data.type)) return { Icon: FileImage, tone: 'image' }
  if (entry.data.type === 'text/csv' || /\.xlsx?$/iu.test(entry.name)) return { Icon: FileSpreadsheet, tone: 'sheet' }
  if (entry.data.type.startsWith('text/')) return { Icon: FileText, tone: 'text' }
  return { Icon: File, tone: 'text' }
}

function sortEntries(entries: Entry[], sort: { key: SortKey; descending: boolean }) {
  return [...entries].sort((left, right) => {
    if (left.kind !== right.kind) return left.kind === 'folder' ? -1 : 1
    const factor = sort.descending ? -1 : 1
    if (sort.key === 'updated') return factor * (left.updatedAt - right.updatedAt)
    if (sort.key === 'size' && left.kind === 'file' && right.kind === 'file')
      return factor * (left.data.size - right.data.size)
    if (sort.key === 'type')
      return factor * (collator.compare(entryType(left), entryType(right)) || collator.compare(left.name, right.name))
    return factor * collator.compare(left.name, right.name)
  })
}

function GalleryPreview({ entry }: { entry: Extract<Entry, { kind: 'file' }> }) {
  const { data } = entry
  const raster = imageTypes.has(data.type)
  const text = canPreviewText(entry)
  const [preview, setPreview] = useState<{ data: Blob; kind: 'image' | 'text'; value: string } | null>(null)

  useEffect(() => {
    let active = true
    const url = raster ? URL.createObjectURL(data) : null
    if (url) {
      void Promise.resolve().then(() => {
        if (active) setPreview({ data, kind: 'image', value: url })
      })
    } else if (text) {
      void data
        .slice(0, 360)
        .text()
        .then(value => {
          if (active) setPreview({ data, kind: 'text', value: value.trim() })
        })
        .catch(() => {})
    }
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [data, raster, text])

  const current = preview?.data === data ? preview : null
  return (
    <div className="gallery-preview" data-preview={current?.kind} aria-hidden>
      {current?.kind === 'image' ? (
        <Image unoptimized fill sizes="(max-width: 640px) 50vw, 320px" src={current.value} alt="" />
      ) : (
        <div className="preview-paper">
          {current?.value ? <pre>{current.value}</pre> : <Icon name="file" size="xl" />}
        </div>
      )}
    </div>
  )
}

interface GallerySectionProps {
  kind: Entry['kind']
  title: string
  entries: Entry[]
  inTrash: boolean
  openEntry: (entry: Entry, trigger: HTMLButtonElement) => void
  renderActions: (entry: Entry) => ReactNode
}

function GallerySection({ kind, title, entries, inTrash, openEntry, renderActions }: GallerySectionProps) {
  return (
    <section className="gallery-section" aria-labelledby={`section-${kind}`}>
      <SectionHeader id={`section-${kind}`} size="sm" title={title} count={entries.length} />
      <ul
        className="file-gallery"
        data-kind={kind}
        role="list"
        aria-label={kind === 'folder' ? 'Folders' : 'File gallery'}
      >
        {entries.map(entry => (
          <li key={entry.id}>
            <Card className="gallery-card">
              <button
                className="gallery-open"
                type="button"
                disabled={inTrash}
                onClick={event => openEntry(entry, event.currentTarget)}
              >
                {entry.kind === 'folder' ? (
                  <span className="folder-symbol">
                    <Icon name="folder" />
                  </span>
                ) : (
                  <GalleryPreview entry={entry} />
                )}
                <span className="gallery-caption">
                  <strong title={entry.name}>{entry.name}</strong>
                  {entry.kind === 'folder' ? (
                    <span className="sr-only">Folder</span>
                  ) : (
                    <span>
                      {entryType(entry)} · {formatBytes(entry.data.size)}
                    </span>
                  )}
                </span>
              </button>
              {entry.starred && <Star className="gallery-star star-indicator" size={15} aria-label="Starred" />}
              {renderActions(entry)}
            </Card>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function FileManager() {
  const [entries, setEntries] = useState<Entry[]>([])
  const [ready, setReady] = useState(false)
  const [initialError, setInitialError] = useState('')
  const [view, setView] = useState<View>('files')
  const [layout, setLayout] = useState<'gallery' | 'list'>('gallery')
  const [folderId, setFolderId] = useState<FolderId>(null)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<{ key: SortKey; descending: boolean }>({ key: 'updated', descending: true })
  const [activeDialog, setDialog] = useState<{ dialog: FileDialog; returnFocus: HTMLElement } | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const [activeMenu, setActiveMenu] = useState<{ id: string; below: boolean; height: number } | null>(null)
  const picker = useRef<HTMLInputElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const sync = useRef<BroadcastChannel | null>(null)
  const dragDepth = useRef(0)

  useEffect(() => {
    let active = true

    function refresh() {
      void readWorkspace()
        .then(items => {
          if (!active) return
          setEntries(items)
          setInitialError('')
          setReady(true)
        })
        .catch(() => {
          if (active) setInitialError('Could not open browser storage. Check that storage is enabled, then reload.')
        })
    }

    refresh()
    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('file-manager-updates') : null
    sync.current = channel
    channel?.addEventListener('message', refresh)

    function focusSearch(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        search.current?.focus()
      }
    }
    window.addEventListener('keydown', focusSearch)

    return () => {
      active = false
      sync.current = null
      channel?.close()
      window.removeEventListener('keydown', focusSearch)
    }
  }, [])

  useEffect(() => {
    if (!activeMenu) return

    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Element && !event.target.closest('.item-actions[data-open="true"]')) {
        setActiveMenu(null)
      }
    }

    document.addEventListener('pointerdown', dismissOutside)
    return () => document.removeEventListener('pointerdown', dismissOutside)
  }, [activeMenu])

  const byId = new Map(entries.map(entry => [entry.id, entry]))
  const liveEntries = entries.filter(entry => isVisible(entry, byId))
  const activeFolder = liveEntries.find(entry => entry.id === folderId && entry.kind === 'folder')
  const parentId = activeFolder?.id ?? null
  const breadcrumbs = entryPath(parentId, byId)
  const locationLabel = activeFolder
    ? activeFolder.name
    : (views.find(option => option.id === view)?.label ?? 'All files')
  const term = query.trim().toLowerCase()
  const candidates =
    view === 'starred'
      ? liveEntries.filter(entry => entry.starred)
      : view === 'trash'
        ? entries.filter(entry => entry.trashedAt !== null)
        : liveEntries.filter(entry =>
            term
              ? parentId === null || entryPath(entry.parentId, byId).some(parent => parent.id === parentId)
              : entry.parentId === parentId
          )
  const visible = sortEntries(
    candidates.filter(entry => !term || entry.name.toLowerCase().includes(term)),
    sort
  )
  const gallerySections = [
    { kind: 'folder', title: 'Folders', entries: visible.filter(entry => entry.kind === 'folder') },
    { kind: 'file', title: 'Files', entries: visible.filter(entry => entry.kind === 'file') }
  ] as const

  function openView(next: View) {
    setView(next)
    setFolderId(null)
    setQuery('')
    setActiveMenu(null)
  }

  function openFolder(id: FolderId) {
    setView('files')
    setFolderId(id)
    setQuery('')
    setActiveMenu(null)
  }

  function openDialog(next: FileDialog, trigger: HTMLElement) {
    const returnFocus = trigger.closest('.item-actions')?.querySelector('button') ?? trigger
    setActiveMenu(null)
    setDialog({ dialog: next, returnFocus })
  }

  async function save(command: Command) {
    const updated = await changeWorkspace(command)
    setEntries(updated)
    sync.current?.postMessage('changed')
    setError('')
    const messages: Record<Command['type'], string> = {
      create: 'Folder created.',
      import: 'Files imported.',
      rename: 'Name updated.',
      move: 'Item moved.',
      star: 'Star updated.',
      trash: 'Moved to Trash.',
      restore: 'Item restored.',
      delete: 'Item permanently deleted.'
    }
    setMessage(command.type === 'import' && command.files.length === 1 ? 'File imported.' : messages[command.type])
  }

  async function run(command: Command) {
    try {
      await save(command)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not save this change.')
    }
  }

  function importFiles(files: FileList | null) {
    if (files?.length && view === 'files' && ready) void run({ type: 'import', parentId, files: Array.from(files) })
  }

  function download(entry: Entry) {
    if (entry.kind !== 'file') return
    const url = URL.createObjectURL(entry.data)
    const link = document.createElement('a')
    link.href = url
    link.download = entry.name
    document.body.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
    setMessage(`Download started for ${entry.name}.`)
  }

  function drop(event: DragEvent<HTMLElement>) {
    if (!event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    dragDepth.current = 0
    setDragging(false)
    importFiles(event.dataTransfer.files)
  }

  function changeSort(key: SortKey) {
    setSort(current => ({ key, descending: current.key === key ? !current.descending : key === 'updated' }))
  }

  function itemActions(entry: Entry) {
    const menu = activeMenu?.id === entry.id ? activeMenu : null

    return (
      <div
        className="item-actions"
        data-open={Boolean(menu)}
        onBlur={event => {
          if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget))
            setActiveMenu(current => (current?.id === entry.id ? null : current))
        }}
        onKeyDown={event => {
          if (event.key === 'Escape' && menu) {
            event.currentTarget.querySelector('button')?.focus()
            setActiveMenu(null)
          }
        }}
      >
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="icon-button"
          aria-label={`Actions for ${entry.name}`}
          aria-expanded={Boolean(menu)}
          aria-controls={menu ? `action-${entry.id}` : undefined}
          onClick={event => {
            if (menu) {
              setActiveMenu(null)
              return
            }
            event.currentTarget.focus({ preventScroll: true })
            const { top, bottom } = event.currentTarget.getBoundingClientRect()
            const below = top < 238 && window.innerHeight - bottom > top
            const height = (below ? window.innerHeight - bottom : top) - 12
            setActiveMenu({ id: entry.id, below, height })
          }}
        >
          <Ellipsis size={20} />
        </Button>
        {menu && (
          <div
            id={`action-${entry.id}`}
            className="action-panel"
            data-below={menu.below}
            style={{ maxHeight: menu.height }}
            onMouseDown={event => {
              // Keep focus on the disclosure until the chosen action receives its click in WebKit.
              if (event.button === 0 && event.target instanceof Element && event.target.closest('button'))
                event.preventDefault()
            }}
          >
            {view === 'trash' ? (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  onClick={() => {
                    setActiveMenu(null)
                    void run({ type: 'restore', id: entry.id })
                  }}
                >
                  <RotateCcw size={16} />
                  Restore
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  className="danger-text"
                  onClick={event => openDialog({ mode: 'delete', entry }, event.currentTarget)}
                >
                  <Trash2 size={16} />
                  Delete permanently
                </Button>
              </>
            ) : (
              <>
                {entry.kind === 'file' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    type="button"
                    onClick={() => {
                      setActiveMenu(null)
                      download(entry)
                    }}
                  >
                    <Download size={16} />
                    Download
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  onClick={event => openDialog({ mode: 'rename', entry }, event.currentTarget)}
                >
                  <Pencil size={16} />
                  Rename
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  onClick={event => openDialog({ mode: 'move', entry }, event.currentTarget)}
                >
                  <Move size={16} />
                  Move
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  onClick={() => {
                    setActiveMenu(null)
                    void run({ type: 'star', id: entry.id })
                  }}
                >
                  <Star size={16} />
                  {entry.starred ? 'Remove star' : 'Star'}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  className="danger-text"
                  onClick={() => {
                    setActiveMenu(null)
                    void run({ type: 'trash', id: entry.id })
                  }}
                >
                  <Trash2 size={16} />
                  Move to Trash
                </Button>
              </>
            )}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="app">
      <a href="#main-content" className="skip-link">
        Skip to files
      </a>
      <ArchiveNotice />
      <header className="masthead">
        <div className="shell masthead-inner">
          <Link href="/" className="brand" aria-label="File Manager home">
            <Image src="/assets/logos/document-stack.svg" alt="" width={36} height={36} priority />
            <span>File Manager</span>
          </Link>
        </div>
      </header>

      <div className="shell workspace">
        <nav className="views" aria-label="Workspace">
          {views.map(({ id, label, icon: ViewIcon }) => (
            <Button
              key={id}
              type="button"
              variant="ghost"
              className="view-button"
              aria-current={view === id ? 'page' : undefined}
              onClick={() => openView(id)}
            >
              <ViewIcon size={16} aria-hidden />
              {label}
            </Button>
          ))}
        </nav>
        <main id="main-content" className="content" tabIndex={-1}>
          <nav className="breadcrumbs" aria-label="Folder path" hidden={view === 'files' && !parentId}>
            <button
              type="button"
              className="breadcrumb-home"
              onClick={() => openFolder(null)}
              aria-current={view === 'files' && !parentId ? 'page' : undefined}
            >
              <FolderOpen size={17} aria-hidden />
              <span>Workspace</span>
            </button>
            {view !== 'files' ? (
              <>
                <ChevronRight size={14} aria-hidden />
                <span aria-current="page">{locationLabel}</span>
              </>
            ) : (
              breadcrumbs.map((folder, index) => (
                <span key={folder.id} className="breadcrumb-item">
                  <ChevronRight size={14} aria-hidden />
                  {index === breadcrumbs.length - 1 ? (
                    <span aria-current="page">{folder.name}</span>
                  ) : (
                    <button type="button" onClick={() => openFolder(folder.id)}>
                      {folder.name}
                    </button>
                  )}
                </span>
              ))
            )}
          </nav>
          <PageHeader
            className="content-heading"
            title={term ? 'Search results' : locationLabel}
            actions={
              view === 'files' && (
                <div className="primary-actions">
                  <Button
                    variant="outline"
                    type="button"
                    disabled={!ready}
                    onClick={event => openDialog({ mode: 'create', parentId }, event.currentTarget)}
                  >
                    <FolderPlus size={17} aria-hidden /> New folder
                  </Button>
                  <Button type="button" disabled={!ready} onClick={() => picker.current?.click()}>
                    <Upload size={17} aria-hidden /> Import files
                  </Button>
                  <input
                    type="file"
                    multiple
                    hidden
                    ref={picker}
                    aria-label="Import files"
                    onChange={event => {
                      importFiles(event.currentTarget.files)
                      event.currentTarget.value = ''
                    }}
                  />
                </div>
              )
            }
          />
          <div className="workspace-bar">
            <div className="search">
              <Search size={16} aria-hidden />
              <Input
                ref={search}
                type="search"
                aria-label="Search files"
                value={query}
                placeholder="Search files…"
                onChange={event => setQuery(event.target.value)}
              />
            </div>
            <div className="layout-actions">
              {layout === 'gallery' && visible.length > 0 && (
                <NativeSelect
                  visualSize="sm"
                  aria-label="Sort files"
                  value={sort.key + (sort.descending ? '-desc' : '')}
                  onChange={event => {
                    const choice = event.currentTarget.value
                    const key = (Object.keys(labels) as SortKey[]).find(
                      value => choice === value || choice === value + '-desc'
                    )
                    if (key) setSort({ key, descending: choice.endsWith('-desc') })
                  }}
                >
                  <option value="updated-desc">Newest first</option>
                  <option value="updated">Oldest first</option>
                  <option value="name">Name A–Z</option>
                  <option value="name-desc">Name Z–A</option>
                  <option value="type">Type A–Z</option>
                  <option value="type-desc">Type Z–A</option>
                  <option value="size-desc">Largest first</option>
                  <option value="size">Smallest first</option>
                </NativeSelect>
              )}
              <div className="view-switch" role="group" aria-label="File layout">
                <Button
                  variant="ghost"
                  size="icon"
                  type="button"
                  aria-label="Gallery view"
                  aria-pressed={layout === 'gallery'}
                  onClick={() => {
                    setActiveMenu(null)
                    setLayout('gallery')
                  }}
                >
                  <LayoutGrid size={17} aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  type="button"
                  aria-label="List view"
                  aria-pressed={layout === 'list'}
                  onClick={() => {
                    setActiveMenu(null)
                    setLayout('list')
                  }}
                >
                  <List size={18} aria-hidden />
                </Button>
              </div>
            </div>
          </div>
          {initialError && (
            <p className="error-message" role="alert">
              {initialError}
            </p>
          )}
          {error && (
            <p className="error-message" role="alert">
              {error}
            </p>
          )}
          <p className="sr-only" aria-live="polite" role="status">
            {message}
          </p>

          <section
            className={`files-section${dragging ? ' dropping' : ''}`}
            aria-label="Workspace contents"
            onDragEnter={event => {
              if (view !== 'files' || !ready || !event.dataTransfer.types.includes('Files')) return
              event.preventDefault()
              dragDepth.current += 1
              setDragging(true)
            }}
            onDragOver={event => {
              if (view === 'files' && ready && event.dataTransfer.types.includes('Files')) {
                event.preventDefault()
                event.dataTransfer.dropEffect = 'copy'
              }
            }}
            onDragLeave={() => {
              if (dragDepth.current > 0) dragDepth.current -= 1
              if (dragDepth.current === 0) setDragging(false)
            }}
            onDrop={drop}
          >
            {dragging && <p className="drop-hint">Drop files to import them</p>}
            {layout === 'gallery' &&
              gallerySections
                .filter(section => section.entries.length > 0)
                .map(section => (
                  <GallerySection
                    key={section.kind}
                    kind={section.kind}
                    title={section.title}
                    entries={section.entries}
                    inTrash={view === 'trash'}
                    openEntry={(entry, trigger) =>
                      entry.kind === 'folder' ? openFolder(entry.id) : openDialog({ mode: 'preview', entry }, trigger)
                    }
                    renderActions={itemActions}
                  />
                ))}
            {layout === 'list' && visible.length > 0 && (
              <div className="file-surface">
                <table className="file-table">
                  <thead>
                    <tr>
                      {(Object.keys(labels) as SortKey[]).map(key => (
                        <th
                          scope="col"
                          key={key}
                          className={`column-${key}`}
                          aria-sort={sort.key === key ? (sort.descending ? 'descending' : 'ascending') : undefined}
                        >
                          <button type="button" onClick={() => changeSort(key)}>
                            {labels[key]}
                            {sort.key === key && (
                              <ArrowDown size={13} className={sort.descending ? '' : 'sort-up'} aria-hidden />
                            )}
                          </button>
                        </th>
                      ))}
                      <th scope="col" className="column-actions">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map(entry => {
                      const { Icon, tone } = itemIcon(entry)
                      return (
                        <tr key={entry.id}>
                          <td className="column-name">
                            <button
                              className="file-name"
                              type="button"
                              disabled={view === 'trash'}
                              onClick={event =>
                                entry.kind === 'folder'
                                  ? openFolder(entry.id)
                                  : openDialog({ mode: 'preview', entry }, event.currentTarget)
                              }
                            >
                              <span className={`item-icon ${tone}`}>
                                <Icon size={18} aria-hidden />
                              </span>
                              <span>{entry.name}</span>
                              {entry.starred && <Star className="star-indicator" size={14} aria-label="Starred" />}
                            </button>
                          </td>
                          <td className="column-type">{entryType(entry)}</td>
                          <td className="column-size">{entry.kind === 'file' ? formatBytes(entry.data.size) : '—'}</td>
                          <td className="column-updated">{date.format(entry.updatedAt)}</td>
                          <td className="column-actions">{itemActions(entry)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {visible.length === 0 && (
              <div className="empty-state">
                <FolderOpen size={26} aria-hidden />
                <p>
                  {initialError
                    ? 'Workspace unavailable'
                    : !ready
                      ? 'Loading files…'
                      : term
                        ? 'No matching files'
                        : view === 'trash'
                          ? 'Trash is empty'
                          : view === 'starred'
                            ? 'No starred items yet'
                            : 'This folder is empty'}
                </p>
                {ready && !term && view === 'files' && (
                  <Button variant="outline" type="button" onClick={() => picker.current?.click()}>
                    <Upload size={16} aria-hidden /> Import files
                  </Button>
                )}
              </div>
            )}
          </section>

          <footer className="workspace-footer">
            <p>
              <CloudOff size={15} aria-hidden /> Files stay in this browser
            </p>
            <Link href="/privacy/">Privacy</Link>
            <span aria-hidden>·</span>
            <a href="https://github.com/santi020k/file-manager">Project history</a>
            <span aria-hidden>·</span>
            <a href="https://santi020k.com/projects/">
              More projects <ArrowRight size={13} aria-hidden />
            </a>
          </footer>
        </main>
      </div>
      {activeDialog && (
        <WorkspaceDialog
          {...activeDialog}
          entries={entries}
          onClose={() => setDialog(null)}
          onSubmit={save}
          onDownload={download}
        />
      )}
    </div>
  )
}
