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

export type Command =
  | { type: 'create'; parentId: FolderId; name: string }
  | { type: 'import'; parentId: FolderId; files: File[] }
  | { type: 'rename'; id: string; name: string }
  | { type: 'move'; id: string; parentId: FolderId }
  | { type: 'star' | 'trash' | 'restore' | 'delete'; id: string }

export function entryPath(id: FolderId, byId: ReadonlyMap<string, Entry>): Entry[] {
  const seen = new Set<string>()
  const result: Entry[] = []

  while (id !== null && !seen.has(id)) {
    const entry = byId.get(id)
    if (!entry) break
    result.unshift(entry)
    seen.add(id)
    id = entry.parentId
  }

  return result
}

export function isVisible(entry: Entry, byId: ReadonlyMap<string, Entry>) {
  return entry.trashedAt === null && entryPath(entry.parentId, byId).every(parent => parent.trashedAt === null)
}

function requireFolder(id: FolderId, byId: ReadonlyMap<string, Entry>) {
  if (id === null) return

  const folder = byId.get(id)
  if (!folder || folder.kind !== 'folder' || !isVisible(folder, byId)) {
    throw new Error('That folder is no longer available.')
  }
}

function fileName(value: string) {
  const name = value.trim().normalize('NFC')
  if (!name || name.length > 255 || /[/:\\\u0000-\u001f\u007f]/u.test(name) || name === '.' || name === '..') {
    throw new Error('Enter a name of 1 to 255 characters without slashes or colons.')
  }
  return name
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

  const lastDot = name.lastIndexOf('.')
  const dot = file && name.length - lastDot <= 20 ? lastDot : -1
  const stem = dot > 0 ? name.slice(0, dot) : name
  const extension = dot > 0 ? name.slice(dot) : ''
  let index = 2
  let alternate: string

  do {
    const suffix = ` (${index})`
    alternate = `${stem.slice(0, 255 - extension.length - suffix.length)}${suffix}${extension}`
    index += 1
  } while (nameTaken(entries, parentId, alternate))

  return alternate
}

function newEntry(name: string, parentId: FolderId, updatedAt: number): EntryBase {
  return { id: crypto.randomUUID(), parentId, name, updatedAt, starred: false, trashedAt: null }
}

export function applyCommand(entries: Entry[], command: Command, now = Date.now()): Entry[] {
  const byId = new Map(entries.map(entry => [entry.id, entry]))

  if (command.type === 'create') {
    requireFolder(command.parentId, byId)
    const name = fileName(command.name)
    if (nameTaken(entries, command.parentId, name)) throw new Error('That name is already in use in this folder.')
    return [...entries, { ...newEntry(name, command.parentId, now), kind: 'folder' }]
  }

  if (command.type === 'import') {
    requireFolder(command.parentId, byId)
    const updated = [...entries]
    for (const file of command.files) {
      const name = availableName(updated, command.parentId, fileName(file.name), true)
      updated.push({ ...newEntry(name, command.parentId, now), kind: 'file', data: file })
    }
    return updated
  }

  const entry = byId.get(command.id)
  if (!entry) throw new Error('This item is no longer available.')

  const replace = (changes: Partial<EntryBase>) =>
    entries.map(item => (item.id === entry.id ? { ...item, ...changes } : item))

  if (command.type === 'delete' || command.type === 'restore') {
    if (entry.trashedAt === null) throw new Error('This item is no longer in Trash.')
    if (command.type === 'delete') {
      return entries.filter(item => !entryPath(item.id, byId).some(parent => parent.id === entry.id))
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
