'use client'

import { Button } from '@santi020k/lumen-react/components/button'
import { Input } from '@santi020k/lumen-react/components/input'
import { Download, FileText, X } from 'lucide-react'
import Image from 'next/image'
import { type SubmitEvent, useEffect, useRef, useState } from 'react'

import { type Command, canPreviewText, type Entry, entryPath, type FolderId, imageTypes, isVisible } from '../lib/files'

type ItemMode = 'delete' | 'move' | 'rename'

export type FileDialog =
  { mode: 'create'; parentId: FolderId } | { mode: ItemMode; entry: Entry } | { mode: 'preview'; entry: Entry }

interface Props {
  dialog: FileDialog
  entries: Entry[]
  returnFocus: HTMLElement
  onClose: () => void
  onSubmit: (command: Command) => Promise<void>
  onDownload: (entry: Entry) => void
}

const forms = {
  create: { heading: 'New folder', submit: 'Create folder' },
  rename: { heading: 'Rename item', submit: 'Save name' },
  move: { heading: 'Move item', submit: 'Move here' },
  delete: { heading: 'Delete permanently', submit: 'Delete permanently' }
}

const unreadable = { kind: 'error', value: 'This file could not be previewed. Download it to open it.' } as const

function Preview({ entry }: { entry: Entry }) {
  const [content, setContent] = useState<{ kind: 'error' | 'image' | 'text'; value: string } | null>(null)

  useEffect(() => {
    if (entry.kind !== 'file') return
    const { data } = entry
    let active = true
    const raster = imageTypes.has(data.type) ? URL.createObjectURL(data) : ''

    if (raster) {
      // Load and clean up the object URL in the same effect.
      void Promise.resolve().then(() => {
        if (active) setContent({ kind: 'image', value: raster })
      })
    } else if (canPreviewText(entry)) {
      const limit = 64 * 1024
      void data
        .slice(0, limit)
        .text()
        .then(value => {
          const note = data.size > limit ? '\n\n[Preview shows the first 64 KB.]' : ''
          if (active) setContent({ kind: 'text', value: value + note })
        })
        .catch(() => {
          if (active) setContent(unreadable)
        })
    }

    return () => {
      active = false
      if (raster) URL.revokeObjectURL(raster)
    }
  }, [entry])

  if (content?.kind === 'image') {
    return (
      <div className="preview-image">
        <Image
          unoptimized
          fill
          sizes="75vw"
          src={content.value}
          alt={entry.name}
          onError={() => setContent(unreadable)}
        />
      </div>
    )
  }
  if (content?.kind === 'text') return <pre>{content.value}</pre>
  return (
    <p className="preview-placeholder">
      <FileText size={28} aria-hidden />
      {content?.value ?? 'No preview for this type of file. Download it to open it.'}
    </p>
  )
}

/** Every visible folder except the item itself and the folders inside it. */
function destinations(entries: Entry[], item: Entry) {
  const byId = new Map(entries.map(entry => [entry.id, entry]))
  return entries
    .filter(entry => entry.kind === 'folder' && isVisible(entry, byId))
    .map(entry => ({ id: entry.id, path: entryPath(entry.id, byId) }))
    .filter(({ path }) => path.every(folder => folder.id !== item.id))
    .map(({ id, path }) => ({ id, label: path.map(folder => folder.name).join(' / ') }))
}

export default function WorkspaceDialog({ dialog, entries, returnFocus, onClose, onSubmit, onDownload }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const [name, setName] = useState(dialog.mode === 'rename' ? dialog.entry.name : '')
  const [destination, setDestination] = useState(dialog.mode === 'move' ? (dialog.entry.parentId ?? '') : '')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const modal = ref.current
    modal?.showModal()
    modal?.querySelector<HTMLElement>('[data-initial-focus]')?.focus()

    return () => {
      modal?.close()
      // The browser returns the focus as the dialog closes, and someone may have moved it since then.
      if (document.activeElement && document.activeElement !== document.body) return
      // A deleted item takes its menu button with it.
      const target = returnFocus.isConnected ? returnFocus : document.getElementById('main-content')
      target?.focus()
    }
  }, [returnFocus])

  function command(): Command | null {
    switch (dialog.mode) {
      case 'create':
        return { type: 'create', name, parentId: dialog.parentId }
      case 'rename':
        return { type: 'rename', id: dialog.entry.id, name }
      case 'move':
        return { type: 'move', id: dialog.entry.id, parentId: destination || null }
      case 'delete':
        return { type: 'delete', id: dialog.entry.id }
      default:
        return null
    }
  }

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const change = command()
    if (busy || !change) return

    setBusy(true)
    setProblem('')
    try {
      await onSubmit(change)
      onClose()
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Could not save this change.')
      setBusy(false)
    }
  }

  return (
    <dialog
      ref={ref}
      className={dialog.mode === 'preview' ? 'dialog preview-dialog' : 'dialog'}
      aria-labelledby="file-dialog-title"
      onCancel={event => {
        if (busy) event.preventDefault()
      }}
      onClose={event => {
        // React's development mode closes and reopens the dialog, and the event arrives after that.
        if (!event.currentTarget.open) onClose()
      }}
    >
      <div className="dialog-inner">
        <header className="dialog-heading">
          <h2 id="file-dialog-title">{dialog.mode === 'preview' ? dialog.entry.name : forms[dialog.mode].heading}</h2>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="icon-button"
            aria-label="Close dialog"
            disabled={busy}
            onClick={onClose}
          >
            <X size={20} aria-hidden />
          </Button>
        </header>
        {dialog.mode === 'preview' ? (
          <>
            <div className="preview" aria-live="polite">
              <Preview entry={dialog.entry} />
            </div>
            <footer className="dialog-actions">
              <Button type="button" onClick={() => onDownload(dialog.entry)}>
                <Download size={16} aria-hidden /> Download
              </Button>
            </footer>
          </>
        ) : (
          <form onSubmit={submit} className="dialog-form">
            {(dialog.mode === 'create' || dialog.mode === 'rename') && (
              <div className="field">
                <label htmlFor="item-name">{dialog.mode === 'create' ? 'Folder name' : 'Name'}</label>
                <Input
                  id="item-name"
                  data-initial-focus
                  type="text"
                  maxLength={255}
                  required
                  autoComplete="off"
                  value={name}
                  onChange={event => setName(event.target.value)}
                />
              </div>
            )}
            {dialog.mode === 'move' && (
              <div className="field">
                <label htmlFor="item-destination">Destination</label>
                <select
                  id="item-destination"
                  data-initial-focus
                  className="ui-select"
                  value={destination}
                  onChange={event => setDestination(event.target.value)}
                >
                  <option value="">All files</option>
                  {destinations(entries, dialog.entry).map(({ id, label }) => (
                    <option value={id} key={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {dialog.mode === 'delete' && (
              <p className="dialog-copy">
                Permanently delete <strong>{dialog.entry.name}</strong>
                {dialog.entry.kind === 'folder' && ' and all its contents'}? You cannot undo this.
              </p>
            )}
            {problem && (
              <p className="error-message" role="alert">
                {problem}
              </p>
            )}
            <footer className="dialog-actions">
              <Button
                type="button"
                variant="outline"
                data-initial-focus={dialog.mode === 'delete' || undefined}
                disabled={busy}
                onClick={onClose}
              >
                Cancel
              </Button>
              <Button type="submit" variant={dialog.mode === 'delete' ? 'destructive' : 'default'} disabled={busy}>
                {busy ? 'Saving…' : forms[dialog.mode].submit}
              </Button>
            </footer>
          </form>
        )}
      </div>
    </dialog>
  )
}
