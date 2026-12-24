import { ArrowDown, File, FileImage, FileSpreadsheet, FileText, Folder, Star } from 'lucide-react'
import type { ReactNode } from 'react'

import { canPreviewText, type Entry, entryType, formatBytes, imageTypes, type Sort, type SortKey } from '../lib/files'

const date = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const columns: { key: SortKey; label: string }[] = [
  { key: 'name', label: 'Name' },
  { key: 'type', label: 'Type' },
  { key: 'size', label: 'Size' },
  { key: 'updated', label: 'Modified' }
]

function itemIcon(entry: Entry) {
  if (entry.kind === 'folder') return Folder
  if (imageTypes.has(entry.data.type)) return FileImage
  if (entry.data.type === 'text/csv' || /\.xlsx?$/iu.test(entry.name)) return FileSpreadsheet
  return canPreviewText(entry) ? FileText : File
}

interface Props {
  entries: Entry[]
  inTrash: boolean
  sort: Sort
  onSort: (key: SortKey) => void
  openEntry: (entry: Entry, trigger: HTMLButtonElement) => void
  renderActions: (entry: Entry) => ReactNode
}

export default function FileList({ entries, inTrash, sort, onSort, openEntry, renderActions }: Props) {
  const direction = sort.descending ? 'descending' : 'ascending'

  return (
    <div className="file-surface">
      <table className="file-table">
        <thead>
          <tr>
            {columns.map(({ key, label }) => (
              <th
                scope="col"
                key={key}
                className={`column-${key}`}
                aria-sort={sort.key === key ? direction : undefined}
              >
                <button className="sort-button" type="button" onClick={() => onSort(key)}>
                  {label}
                  {sort.key === key && <ArrowDown size={13} className={sort.descending ? '' : 'sort-up'} aria-hidden />}
                </button>
              </th>
            ))}
            <th scope="col" className="column-actions">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.map(entry => {
            const EntryIcon = itemIcon(entry)
            return (
              <tr key={entry.id}>
                <td className="column-name">
                  <button
                    className="file-name"
                    type="button"
                    disabled={inTrash}
                    onClick={event => openEntry(entry, event.currentTarget)}
                  >
                    <span className="item-icon">
                      <EntryIcon size={18} aria-hidden />
                    </span>
                    <span>{entry.name}</span>
                    {entry.starred && <Star className="star-indicator" size={14} aria-label="Starred" />}
                  </button>
                </td>
                <td className="column-type">{entryType(entry)}</td>
                <td className="column-size">{entry.kind === 'file' ? formatBytes(entry.data.size) : '—'}</td>
                <td className="column-updated">{date.format(entry.updatedAt)}</td>
                <td className="column-actions">{renderActions(entry)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
