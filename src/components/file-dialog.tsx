'use client'

import { Button } from '@santi020k/lumen-react/components/button'
import { Input } from '@santi020k/lumen-react/components/input'
import { Download, FileText, X } from 'lucide-react'
import Image from 'next/image'
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'

import { type Command, canPreviewText, type Entry, entryPath, type FolderId, imageTypes, isVisible } from '../lib/files'

export type FileDialog =
  | { mode: 'create'; parentId: FolderId }
  | { mode: 'rename' | 'move' | 'delete' | 'preview'; entry: Entry }

interface Props {
  dialog: FileDialog
  entries: Entry[]
  returnFocus: HTMLElement
  onClose: () => void
  onSubmit: (command: Command) => Promise<void>
  onDownload: (entry: Entry) => void
}

const headings = {
  create: 'New folder',
  rename: 'Rename item',
  move: 'Move item',
  delete: 'Delete permanently',
  preview: 'Preview'
}

export default function WorkspaceDialog({ dialog, entries, returnFocus, onClose, onSubmit, onDownload }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const entry = 'entry' in dialog ? dialog.entry : undefined
  const [name, setName] = useState(entry?.name ?? '')
  const [destination, setDestination] = useState(entry?.parentId ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [content, setContent] = useState<{ kind: 'text' | 'image' | 'error'; value: string } | null>(null)

  useEffect(() => {
    const modal = ref.current
    modal?.showModal()

    return () => {
      modal?.close()
      if (returnFocus.isConnected) returnFocus.focus()
    }
  }, [returnFocus])

  useEffect(() => {
    if (dialog.mode !== 'preview' || !entry || entry.kind !== 'file') return
    const data = entry.data
    let active = true
    const raster = imageTypes.has(data.type) ? URL.createObjectURL(data) : ''
    const text = canPreviewText(entry)

    if (raster) {
      // Load and clean up the object URL in the same effect.
      void Promise.resolve().then(() => {
        if (active) setContent({ kind: 'image', value: raster })
      })
    } else if (text) {
      const limit = 64 * 1024
      void data
        .slice(0, limit)
        .text()
        .then(value => {
          if (active)
            setContent({
              kind: 'text',
              value: value + (data.size > limit ? '\n\n[Preview shows the first 64 KB.]' : '')
            })
        })
        .catch(() => {
          if (active) setContent({ kind: 'error', value: 'This file could not be previewed.' })
        })
    }

    return () => {
      active = false
      if (raster) URL.revokeObjectURL(raster)
    }
  }, [dialog.mode, entry])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return

    let command: Command
    if (dialog.mode === 'create') command = { type: 'create', name, parentId: dialog.parentId }
    else if (dialog.mode === 'rename') command = { type: 'rename', id: dialog.entry.id, name }
    else if (dialog.mode === 'move') command = { type: 'move', id: dialog.entry.id, parentId: destination || null }
    else if (dialog.mode === 'delete') command = { type: 'delete', id: dialog.entry.id }
    else return

    setBusy(true)
    setError('')
    try {
      await onSubmit(command)
      onClose()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not save this change.')
      setBusy(false)
    }
  }

  const title = dialog.mode === 'preview' ? entry?.name : headings[dialog.mode]
  let body: ReactNode
  if (dialog.mode === 'create' || dialog.mode === 'rename') {
    body = (
      <label className="field-label">
        {dialog.mode === 'create' ? 'Folder name' : 'Name'}
        <Input
          autoFocus
          type="text"
          maxLength={255}
          required
          value={name}
          onChange={event => setName(event.target.value)}
        />
      </label>
    )
  } else if (dialog.mode === 'move') {
    const byId = new Map(entries.map(item => [item.id, item]))
    const folders = entries.filter(
      candidate =>
        candidate.kind === 'folder' &&
        isVisible(candidate, byId) &&
        !entryPath(candidate.id, byId).some(parent => parent.id === dialog.entry.id)
    )
    body = (
      <label className="field-label">
        Destination
        <select autoFocus value={destination} onChange={event => setDestination(event.target.value)}>
          <option value="">All files</option>
          {folders.map(folder => (
            <option value={folder.id} key={folder.id}>
              {entryPath(folder.id, byId)
                .map(parent => parent.name)
                .join(' / ')}
            </option>
          ))}
        </select>
      </label>
    )
  } else if (dialog.mode === 'delete') {
    body = (
      <p className="dialog-copy">
        Permanently delete <strong>{dialog.entry.name}</strong>
        {dialog.entry.kind === 'folder' ? ' and all its contents' : ''}?
      </p>
    )
  }

  return (
    <dialog
      ref={ref}
      className={dialog.mode === 'preview' ? 'dialog preview-dialog' : 'dialog'}
      aria-labelledby="file-dialog-title"
      onCancel={event => {
        if (busy) event.preventDefault()
      }}
      onClose={onClose}
    >
      <div className="dialog-inner">
        <header className="dialog-heading">
          <h2 id="file-dialog-title">{title}</h2>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="icon-button"
            aria-label="Close dialog"
            disabled={busy}
            onClick={onClose}
          >
            <X size={20} />
          </Button>
        </header>
        {dialog.mode === 'preview' && entry ? (
          <>
            <div className="preview" aria-live="polite">
              {content?.kind === 'image' ? (
                <div className="preview-image">
                  <Image unoptimized fill sizes="75vw" src={content.value} alt={entry.name} />
                </div>
              ) : content?.kind === 'text' ? (
                <pre>{content.value}</pre>
              ) : (
                <p className="preview-placeholder">
                  <FileText size={28} aria-hidden />
                  {content?.value ?? 'Download this file to open it.'}
                </p>
              )}
            </div>
            <footer className="dialog-actions">
              <Button type="button" onClick={() => onDownload(entry)}>
                <Download size={16} /> Download
              </Button>
            </footer>
          </>
        ) : (
          <form onSubmit={submit} className="dialog-form">
            {body}
            {error && (
              <p className="error-message" role="alert">
                {error}
              </p>
            )}
            <footer className="dialog-actions">
              <Button
                type="button"
                variant="outline"
                autoFocus={dialog.mode === 'delete'}
                disabled={busy}
                onClick={onClose}
              >
                Cancel
              </Button>
              <Button type="submit" variant={dialog.mode === 'delete' ? 'destructive' : 'default'} disabled={busy}>
                {busy
                  ? 'Saving…'
                  : dialog.mode === 'create'
                    ? 'Create folder'
                    : dialog.mode === 'rename'
                      ? 'Save name'
                      : dialog.mode === 'move'
                        ? 'Move here'
                        : 'Delete permanently'}
              </Button>
            </footer>
          </form>
        )}
      </div>
    </dialog>
  )
}
