export type FolderId = string | null

interface EntryBase {
  id: string
  parentId: FolderId
  name: string
  updatedAt: number
  starred: boolean
  trashedAt: number | null
}

export type Entry = EntryBase & ({ kind: 'folder' } | { kind: 'file'; data: Blob })

/** A file to import, inside the folders it came from. An item without a file keeps an empty folder. */
export interface ImportItem {
  file: File | null
  folders: string[]
}

export type Command =
  | { type: 'create'; parentId: FolderId; name: string }
  | { type: 'import'; parentId: FolderId; items: ImportItem[] }
  | { type: 'rename'; id: string; name: string }
  | { type: 'move'; id: string; parentId: FolderId }
  | { type: 'star' | 'trash' | 'restore' | 'delete'; id: string }

export function entryPath(id: FolderId, byId: ReadonlyMap<string, Entry>): Entry[] {
  const path = new Set<Entry>()
  let entry = id === null ? undefined : byId.get(id)

  while (entry && !path.has(entry)) {
    path.add(entry)
    entry = entry.parentId === null ? undefined : byId.get(entry.parentId)
  }

  return [...path].reverse()
}

export function isVisible(entry: Entry, byId: ReadonlyMap<string, Entry>) {
  return entry.trashedAt === null && entryPath(entry.parentId, byId).every(parent => parent.trashedAt === null)
}

function requireFolder(id: FolderId, byId: ReadonlyMap<string, Entry>) {
  if (id === null) return

  const folder = byId.get(id)
  if (folder?.kind !== 'folder' || !isVisible(folder, byId)) {
    throw new Error('That folder is no longer available.')
  }
}

const maxNameLength = 255
// Slashes, colons, and control characters.
const forbidden = /[/:\\\p{Cc}]/u

function fileName(value: string) {
  const name = value.trim().normalize('NFC')
  if (!name || name.length > maxNameLength || forbidden.test(name) || name === '.' || name === '..') {
    throw new Error('Enter a name of 1 to 255 characters without slashes or colons.')
  }
  return name
}

/** Shortens the name to fit, and keeps the extension of a file. */
function fitName(name: string, file: boolean, suffix = '') {
  const lastDot = name.lastIndexOf('.')
  const dot = file && name.length - lastDot <= 20 ? lastDot : -1
  const stem = dot > 0 ? name.slice(0, dot) : name
  const extension = dot > 0 ? name.slice(dot) : ''
  return `${stem.slice(0, maxNameLength - extension.length - suffix.length)}${suffix}${extension}`
}

/** Other systems allow names that this workspace rejects. Clean them, so one file cannot stop an import. */
function importName(value: string, file: boolean) {
  const name = value.normalize('NFC').split(forbidden).join('-').trim()
  return !name || name === '.' || name === '..' ? 'Untitled' : fitName(name, file)
}

function nameTaken(entries: Entry[], parentId: FolderId, name: string, exclude?: string) {
  return entries.some(
    entry =>
      entry.id !== exclude &&
      entry.parentId === parentId &&
      entry.trashedAt === null &&
      entry.name.toLowerCase() === name.toLowerCase()
  )
}

function availableName(entries: Entry[], parentId: FolderId, name: string, file: boolean) {
  if (!nameTaken(entries, parentId, name)) return name

  let index = 2
  let alternate: string

  do {
    alternate = fitName(name, file, ` (${index})`)
    index += 1
  } while (nameTaken(entries, parentId, alternate))

  return alternate
}

function newEntry(name: string, parentId: FolderId, updatedAt: number): EntryBase {
  return { id: crypto.randomUUID(), parentId, name, updatedAt, starred: false, trashedAt: null }
}

function importItems(entries: Entry[], parentId: FolderId, items: ImportItem[], now: number) {
  const updated = [...entries]
  const folderIds = new Map<string, string>()

  for (const { file, folders } of items) {
    let target = parentId
    let path = ''

    for (const folder of folders) {
      path += `/${folder}`
      let id = folderIds.get(path)
      if (!id) {
        const name = availableName(updated, target, importName(folder, false), false)
        const entry = newEntry(name, target, now)
        updated.push({ ...entry, kind: 'folder' })
        folderIds.set(path, entry.id)
        id = entry.id
      }
      target = id
    }

    if (file) {
      const name = availableName(updated, target, importName(file.name, true), true)
      updated.push({ ...newEntry(name, target, now), kind: 'file', data: file })
    }
  }

  return updated
}

/** An item trashed on its own stays in Trash when the folder around it is deleted. */
function isDeletedWith(item: Entry, folderId: string, byId: ReadonlyMap<string, Entry>) {
  const path = entryPath(item.id, byId)
  const index = path.findIndex(parent => parent.id === folderId)
  return index !== -1 && path.slice(index + 1).every(parent => parent.trashedAt === null)
}

export function applyCommand(entries: Entry[], command: Command, now = Date.now()): Entry[] {
  const byId = new Map(entries.map(item => [item.id, item]))

  if (command.type === 'create') {
    requireFolder(command.parentId, byId)
    const name = fileName(command.name)
    if (nameTaken(entries, command.parentId, name)) throw new Error('That name is already in use in this folder.')
    return [...entries, { ...newEntry(name, command.parentId, now), kind: 'folder' }]
  }

  if (command.type === 'import') {
    requireFolder(command.parentId, byId)
    return importItems(entries, command.parentId, command.items, now)
  }

  const entry = byId.get(command.id)
  if (!entry) throw new Error('This item is no longer available.')

  const replace = (changes: Partial<EntryBase>) =>
    entries.map(item => (item.id === entry.id ? { ...item, ...changes } : item))

  if (command.type === 'delete' || command.type === 'restore') {
    if (entry.trashedAt === null) throw new Error('This item is no longer in Trash.')
    if (command.type === 'delete') {
      return entries.filter(item => !isDeletedWith(item, entry.id, byId))
    }

    const original = entry.parentId === null ? undefined : byId.get(entry.parentId)
    const parentId = original?.kind === 'folder' && isVisible(original, byId) ? original.id : null
    return replace({
      parentId,
      name: availableName(entries, parentId, entry.name, entry.kind === 'file'),
      trashedAt: null,
      updatedAt: now
    })
  }

  if (!isVisible(entry, byId)) throw new Error('This item is no longer available in this folder.')

  switch (command.type) {
    case 'rename': {
      const name = fileName(command.name)
      if (nameTaken(entries, entry.parentId, name, entry.id))
        throw new Error('That name is already in use in this folder.')
      return replace({ name, updatedAt: now })
    }
    case 'move':
      requireFolder(command.parentId, byId)
      if (entry.parentId === command.parentId) return entries
      if (entryPath(command.parentId, byId).some(parent => parent.id === entry.id)) {
        throw new Error('Choose a folder outside this item.')
      }
      if (nameTaken(entries, command.parentId, entry.name))
        throw new Error('That name is already in use in the destination.')
      return replace({ parentId: command.parentId, updatedAt: now })
    case 'star':
      return replace({ starred: !entry.starred })
    case 'trash':
      return replace({ trashedAt: now })
  }
}

export type SortKey = 'name' | 'type' | 'size' | 'updated'

export interface Sort {
  key: SortKey
  descending: boolean
}

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' })

function compareEntries(left: Entry, right: Entry, key: SortKey) {
  const byName = collator.compare(left.name, right.name)
  if (key === 'updated') return left.updatedAt - right.updatedAt || byName
  if (key === 'type') return collator.compare(entryType(left), entryType(right)) || byName
  if (key === 'size' && left.kind === 'file' && right.kind === 'file') return left.data.size - right.data.size || byName
  return byName
}

/** Folders come first in either direction. */
export function sortEntries(entries: Entry[], { key, descending }: Sort) {
  const factor = descending ? -1 : 1
  return entries.toSorted((left, right) => {
    if (left.kind !== right.kind) return left.kind === 'folder' ? -1 : 1
    return factor * compareEntries(left, right, key)
  })
}

export function formatBytes(size: number) {
  if (size < 1_024) return `${size} B`
  const unit = Math.min(Math.floor(Math.log(size) / Math.log(1_024)), 3)
  const count = size / 1_024 ** unit
  return `${new Intl.NumberFormat('en', { maximumFractionDigits: 1 }).format(count)} ${['B', 'KB', 'MB', 'GB'][unit]}`
}

export function entryType(entry: Entry) {
  if (entry.kind === 'folder') return 'Folder'
  const extension = entry.name.split('.').pop()
  return extension && extension !== entry.name ? extension.toUpperCase() : 'File'
}

export const imageTypes = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'])

export function canPreviewText(file: Extract<Entry, { kind: 'file' }>) {
  return file.data.type.startsWith('text/') || /\.(?:csv|json|md|txt|log)$/iu.test(file.name)
}
