import { Card } from '@santi020k/lumen-react/components/card'
import { SectionHeader } from '@santi020k/lumen-react/server'
import { File, Folder, Star } from 'lucide-react'
import Image from 'next/image'
import { type ReactNode, useEffect, useState } from 'react'

import { canPreviewText, type Entry, entryType, formatBytes, imageTypes } from '../lib/files'

function GalleryPreview({ entry }: { entry: Extract<Entry, { kind: 'file' }> }) {
  const { data } = entry
  const raster = imageTypes.has(data.type)
  const text = canPreviewText(entry)
  const [preview, setPreview] = useState<{ data: Blob; kind: 'image' | 'text'; value: string } | null>(null)
  const [unreadable, setUnreadable] = useState<Blob | null>(null)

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
        .catch(() => {
          if (active) setUnreadable(data)
        })
    }
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [data, raster, text])

  const current = preview?.data === data && unreadable !== data ? preview : null
  return (
    <div className="gallery-preview" data-preview={current?.kind} aria-hidden>
      {current?.kind === 'image' ? (
        <Image
          unoptimized
          fill
          sizes="(max-width: 640px) 50vw, 320px"
          src={current.value}
          alt=""
          draggable={false}
          onError={() => setUnreadable(data)}
        />
      ) : (
        <div className="preview-paper">
          {current?.value ? <pre>{current.value}</pre> : <File size={32} strokeWidth={1.5} />}
        </div>
      )}
    </div>
  )
}

interface SectionProps {
  kind: Entry['kind']
  title: string
  entries: Entry[]
  inTrash: boolean
  openEntry: (entry: Entry, trigger: HTMLButtonElement) => void
  renderActions: (entry: Entry) => ReactNode
}

function GallerySection({ kind, title, entries, inTrash, openEntry, renderActions }: SectionProps) {
  return (
    <section className="gallery-section" aria-labelledby={`section-${kind}`}>
      <SectionHeader id={`section-${kind}`} size="sm" title={title} count={entries.length} />
      <ul className="file-gallery" data-kind={kind} aria-label={kind === 'folder' ? 'Folders' : 'File gallery'}>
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
                    <Folder size={18} aria-hidden />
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

export default function Gallery({ entries, ...props }: Omit<SectionProps, 'kind' | 'title'>) {
  const sections = [
    { kind: 'folder', title: 'Folders', entries: entries.filter(entry => entry.kind === 'folder') },
    { kind: 'file', title: 'Files', entries: entries.filter(entry => entry.kind === 'file') }
  ] as const

  return sections
    .filter(section => section.entries.length > 0)
    .map(section => <GallerySection key={section.kind} {...section} {...props} />)
}
