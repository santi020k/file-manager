'use client'

import { Button } from '@santi020k/lumen-react/components/button'
import { Input } from '@santi020k/lumen-react/components/input'
import { PageHeader } from '@santi020k/lumen-react/server'
import { CloudOff, FolderOpen, FolderPlus, LayoutGrid, List, Search, Star, Trash2, Upload } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import { droppedItems } from '../lib/drop'
import {
  type Command,
  type Entry,
  entryPath,
  type FolderId,
  type ImportItem,
  isVisible,
  type Sort,
  type SortKey,
  sortEntries
} from '../lib/files'
import { changeWorkspace, readWorkspace } from '../lib/workspace'
import ArchiveNotice from './archive-notice'
import Breadcrumbs from './breadcrumbs'
import WorkspaceDialog, { type FileDialog } from './file-dialog'
import FileList from './file-list'
import Gallery from './gallery'
import ItemMenu, { type ItemAction } from './item-menu'
import Masthead from './masthead'
import useFileDrop from './use-file-drop'

const views = {
  files: { label: 'All files', icon: LayoutGrid, empty: 'This folder is empty' },
  starred: { label: 'Starred', icon: Star, empty: 'No starred items yet' },
  trash: { label: 'Trash', icon: Trash2, empty: 'Trash is empty' }
} as const

type View = keyof typeof views

const sortOptions: { label: string; sort: Sort }[] = [
  { label: 'Newest first', sort: { key: 'updated', descending: true } },
  { label: 'Oldest first', sort: { key: 'updated', descending: false } },
  { label: 'Name A–Z', sort: { key: 'name', descending: false } },
  { label: 'Name Z–A', sort: { key: 'name', descending: true } },
  { label: 'Type A–Z', sort: { key: 'type', descending: false } },
  { label: 'Type Z–A', sort: { key: 'type', descending: true } },
  { label: 'Largest first', sort: { key: 'size', descending: true } },
  { label: 'Smallest first', sort: { key: 'size', descending: false } }
]

const savedMessages: Record<Command['type'], string> = {
  create: 'Folder created.',
  import: 'Files imported.',
  rename: 'Name updated.',
  move: 'Item moved.',
  star: 'Star updated.',
  trash: 'Moved to Trash.',
  restore: 'Item restored.',
  delete: 'Item permanently deleted.'
}

export default function FileManager() {
  const [entries, setEntries] = useState<Entry[]>([])
  const [ready, setReady] = useState(false)
  const [unavailable, setUnavailable] = useState('')
  const [view, setView] = useState<View>('files')
  const [layout, setLayout] = useState<'gallery' | 'list'>('gallery')
  const [folderId, setFolderId] = useState<FolderId>(null)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>({ key: 'updated', descending: true })
  const [activeDialog, setDialog] = useState<{ dialog: FileDialog; returnFocus: HTMLElement } | null>(null)
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  const picker = useRef<HTMLInputElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const sync = useRef<BroadcastChannel | null>(null)
  const dragging = useFileDrop(ready && view === 'files' && !activeDialog, transfer => {
    void droppedItems(transfer).then(importItems).catch(reportProblem)
  })

  useEffect(() => {
    let active = true

    function refresh() {
      void readWorkspace()
        .then(items => {
          if (!active) return
          setEntries(items)
          setUnavailable('')
          setReady(true)
        })
        .catch(() => {
          if (active) setUnavailable('Could not open browser storage. Check that storage is enabled, then reload.')
        })
    }

    refresh()
    const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('file-manager-updates')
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

  const byId = new Map(entries.map(entry => [entry.id, entry]))
  const liveEntries = entries.filter(entry => isVisible(entry, byId))
  const activeFolder = liveEntries.find(entry => entry.id === folderId && entry.kind === 'folder')
  const parentId = activeFolder?.id ?? null
  const term = query.trim().toLowerCase()
  const visible = sortEntries(
    candidates().filter(entry => !term || entry.name.toLowerCase().includes(term)),
    sort
  )

  function candidates() {
    if (view === 'starred') return liveEntries.filter(entry => entry.starred)
    if (view === 'trash') return entries.filter(entry => entry.trashedAt !== null)
    if (!term) return liveEntries.filter(entry => entry.parentId === parentId)
    if (parentId === null) return liveEntries
    return liveEntries.filter(entry => entryPath(entry.parentId, byId).some(parent => parent.id === parentId))
  }

  const loading = !ready && !unavailable

  function emptyMessage() {
    if (unavailable) return 'Workspace unavailable'
    if (loading) return 'Loading files…'
    return term ? 'No matching files' : views[view].empty
  }

  function open(next: View, folder: FolderId = null) {
    setView(next)
    setFolderId(folder)
    setQuery('')
    setProblem('')
  }

  function openDialog(dialog: FileDialog, returnFocus: HTMLElement) {
    setProblem('')
    setDialog({ dialog, returnFocus })
  }

  function openEntry(entry: Entry, trigger: HTMLElement) {
    if (entry.kind === 'folder') open('files', entry.id)
    else openDialog({ mode: 'preview', entry }, trigger)
  }

  function reportProblem(error: unknown) {
    setProblem(error instanceof Error ? error.message : 'Could not save this change.')
  }

  async function save(command: Command) {
    const updated = await changeWorkspace(command)
    setEntries(updated)
    sync.current?.postMessage('changed')
    setProblem('')
    setMessage(command.type === 'import' && command.items.length === 1 ? 'File imported.' : savedMessages[command.type])
  }

  async function run(command: Command) {
    try {
      await save(command)
      // The item leaves this list, and the menu button that has the focus goes with it.
      if (command.type === 'trash' || command.type === 'restore') document.getElementById('main-content')?.focus()
    } catch (error) {
      reportProblem(error)
    }
  }

  function importItems(items: ImportItem[]) {
    if (items.length > 0) void run({ type: 'import', parentId, items })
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

  function changeSort(key: SortKey) {
    setSort(current => ({ key, descending: current.key === key ? !current.descending : key === 'updated' }))
  }

  function runAction(action: ItemAction, entry: Entry, trigger: HTMLElement) {
    if (action === 'download') download(entry)
    else if (action === 'rename' || action === 'move' || action === 'delete')
      openDialog({ mode: action, entry }, trigger)
    else void run({ type: action, id: entry.id })
  }

  const listing = {
    entries: visible,
    inTrash: view === 'trash',
    openEntry,
    renderActions: (entry: Entry) => <ItemMenu entry={entry} inTrash={view === 'trash'} onAction={runAction} />
  }

  return (
    <div className="app">
      <a href="#main-content" className="skip-link">
        Skip to files
      </a>
      <ArchiveNotice />
      <Masthead />

      <div className="shell workspace">
        <nav className="views" aria-label="Workspace">
          {(Object.keys(views) as View[]).map(id => {
            const { label, icon: ViewIcon } = views[id]
            return (
              <Button
                key={id}
                type="button"
                variant="ghost"
                className="view-button"
                aria-current={view === id ? 'page' : undefined}
                onClick={() => open(id)}
              >
                <ViewIcon size={16} aria-hidden />
                {label}
              </Button>
            )
          })}
        </nav>
        <main id="main-content" className="content" tabIndex={-1}>
          {(view !== 'files' || activeFolder) && (
            <Breadcrumbs
              folders={entryPath(parentId, byId)}
              view={view === 'files' ? undefined : views[view].label}
              openFolder={id => open('files', id)}
            />
          )}
          <PageHeader
            className="content-heading"
            title={term ? 'Search results' : (activeFolder?.name ?? views[view].label)}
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
                      importItems(Array.from(event.currentTarget.files ?? [], file => ({ file, folders: [] })))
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
              {(loading || visible.length > 0) && (
                <select
                  className="ui-select ui-select--sm"
                  aria-label="Sort files"
                  value={sortOptions.findIndex(
                    option => option.sort.key === sort.key && option.sort.descending === sort.descending
                  )}
                  onChange={event => setSort(sortOptions[Number(event.currentTarget.value)].sort)}
                >
                  {sortOptions.map(({ label }, index) => (
                    <option key={label} value={index}>
                      {label}
                    </option>
                  ))}
                </select>
              )}
              <fieldset className="view-switch" aria-label="File layout">
                <Button
                  variant="ghost"
                  size="icon"
                  type="button"
                  aria-label="Gallery view"
                  aria-pressed={layout === 'gallery'}
                  onClick={() => setLayout('gallery')}
                >
                  <LayoutGrid size={17} aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  type="button"
                  aria-label="List view"
                  aria-pressed={layout === 'list'}
                  onClick={() => setLayout('list')}
                >
                  <List size={18} aria-hidden />
                </Button>
              </fieldset>
            </div>
          </div>
          {(unavailable || problem) && (
            <p className="error-message" role="alert">
              {unavailable || problem}
            </p>
          )}
          <p className="sr-only" aria-live="polite" role="status">
            {message}
          </p>

          <section className={dragging ? 'files-section dropping' : 'files-section'} aria-label="Workspace contents">
            {dragging && <p className="drop-hint">Drop files or folders to import them</p>}
            {layout === 'gallery' && <Gallery {...listing} />}
            {layout === 'list' && visible.length > 0 && <FileList {...listing} sort={sort} onSort={changeSort} />}
            {visible.length === 0 && (
              <div className={loading ? 'empty-state loading' : 'empty-state'}>
                <FolderOpen size={26} aria-hidden />
                <p>{emptyMessage()}</p>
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
            <Link href="/about/">About</Link>
            <Link href="/privacy/">Privacy</Link>
            <a href="https://github.com/santi020k/file-manager">Source code</a>
            <a href="https://santi020k.com/projects/">More projects</a>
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
