import { ChevronRight, FolderOpen } from 'lucide-react'

import type { Entry, FolderId } from '../lib/files'

interface Props {
  folders: Entry[]
  /** The name of a view that is not a folder, such as Trash. */
  view?: string
  openFolder: (id: FolderId) => void
}

export default function Breadcrumbs({ folders, view, openFolder }: Props) {
  const current = view ?? folders.at(-1)?.name
  const parents = view ? [] : folders.slice(0, -1)

  return (
    <nav className="breadcrumbs" aria-label="Folder path">
      <button type="button" onClick={() => openFolder(null)}>
        <FolderOpen size={17} aria-hidden />
        <span>Workspace</span>
      </button>
      {parents.map(folder => (
        <span key={folder.id} className="breadcrumb-item">
          <ChevronRight size={14} aria-hidden />
          <button type="button" onClick={() => openFolder(folder.id)}>
            {folder.name}
          </button>
        </span>
      ))}
      <span className="breadcrumb-item">
        <ChevronRight size={14} aria-hidden />
        <span aria-current="page">{current}</span>
      </span>
    </nav>
  )
}
