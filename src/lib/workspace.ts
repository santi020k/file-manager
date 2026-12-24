import { applyCommand, type Command, type Entry } from './files'

const databaseName = 'file-manager-workspace'
const storeName = 'entries'
const initialDate = Date.UTC(2026, 11, 12, 12)
const filename = 'Studio palette.png'

interface FileBytes {
  bytes: ArrayBuffer
  type: string
}

type StoredEntry =
  Extract<Entry, { kind: 'folder' }> | (Omit<Extract<Entry, { kind: 'file' }>, 'data'> & { data: Blob | FileBytes })

async function fileBytes(blob: Blob): Promise<FileBytes> {
  return { bytes: await blob.arrayBuffer(), type: blob.type }
}

function restoreEntry(entry: StoredEntry): Entry {
  if (entry.kind === 'folder') return entry
  const { data } = entry
  return { ...entry, data: data instanceof Blob ? data : new Blob([data.bytes], { type: data.type }) }
}

function starterEntries(palette: Blob | null): Entry[] {
  const common = { parentId: null, updatedAt: initialDate, starred: false, trashedAt: null }
  const entries: Entry[] = [
    { ...common, id: 'design', kind: 'folder', name: 'Design files' },
    { ...common, id: 'notes', kind: 'folder', name: 'Project notes', updatedAt: initialDate - 86_400_000 },
    { ...common, id: 'media', kind: 'folder', name: 'Reference media', updatedAt: initialDate - 172_800_000 },
    {
      ...common,
      id: 'guide',
      kind: 'file',
      name: 'Workspace guide.md',
      starred: true,
      data: new Blob(
        [
          [
            '# Workspace guide',
            '',
            'This sample workspace includes a few files you can open, move, rename, or download.',
            '',
            'Add your own files with Import files, or drop files and folders onto the file list.',
            'Organize them in folders, mark useful files with a star, or find them with search.',
            'Items moved to Trash can be restored until you permanently delete them.',
            '',
            'File Manager stores this workspace in this browser. Download a copy of anything you want to keep elsewhere.'
          ].join('\n')
        ],
        { type: 'text/markdown' }
      )
    },
    {
      ...common,
      id: 'checklist',
      kind: 'file',
      name: 'Launch checklist.csv',
      updatedAt: initialDate - 86_400_000,
      data: new Blob(
        [
          'Task,Owner,Status\nReview designs,Design,Done\nCheck mobile layout,Engineering,In progress\nPublish notes,Editorial,Planned\n'
        ],
        { type: 'text/csv' }
      )
    },
    {
      ...common,
      id: 'notes-brief',
      kind: 'file',
      parentId: 'notes',
      name: 'Project brief.txt',
      data: new Blob(
        [
          'Project brief\n\nCollect useful materials, organize them into folders, and share downloads when the project is ready.'
        ],
        { type: 'text/plain' }
      )
    },
    {
      ...common,
      id: 'art-direction',
      kind: 'file',
      parentId: 'design',
      name: 'Art direction.txt',
      data: new Blob(['Art direction\n\nUse cool shades of teal with a clear, quiet hierarchy.'], {
        type: 'text/plain'
      })
    }
  ]

  if (palette) {
    entries.push({ ...common, id: 'palette', kind: 'file', name: filename, data: palette })
    entries.push({
      ...common,
      id: 'palette-reference',
      kind: 'file',
      parentId: 'media',
      name: filename,
      data: palette
    })
  }
  return entries
}

/** Opens the workspace. Without entries for a first visit, it resolves to null instead of creating one. */
function openDatabase(initialEntries: StoredEntry[] | null): Promise<IDBDatabase | null> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1)
    let missing = false

    request.onupgradeneeded = () => {
      if (!initialEntries) {
        missing = true
        request.transaction?.abort()
        return
      }
      const store = request.result.createObjectStore(storeName, { keyPath: 'id' })
      for (const entry of initialEntries) store.add(entry)
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = event => {
      if (!missing) {
        reject(request.error)
        return
      }
      // Firefox reports the aborted upgrade as an uncaught error unless this handles it.
      event.preventDefault()
      resolve(null)
    }
    request.onblocked = () => reject(new Error('Close other File Manager tabs and try again.'))
  })
}

async function createDatabase() {
  const palette = await fetch('/samples/studio-palette.png')
    .then(response => (response.ok ? response.blob() : null))
    .catch(() => null)
  // Store portable byte buffers. Existing workspaces can still contain blobs.
  const initialEntries = await Promise.all(
    starterEntries(palette).map(async entry =>
      entry.kind === 'file' ? { ...entry, data: await fileBytes(entry.data) } : entry
    )
  )
  return openDatabase(initialEntries)
}

let databasePromise: Promise<IDBDatabase> | undefined

async function connect() {
  // A returning visitor's workspace opens without loading the starter files.
  const database = (await openDatabase(null)) ?? (await createDatabase())
  if (!database) throw new Error('The workspace could not be created.')
  database.onversionchange = () => {
    database.close()
    databasePromise = undefined
  }
  return database
}

function connection() {
  databasePromise ??= connect().catch((error: unknown) => {
    databasePromise = undefined
    throw error
  })
  return databasePromise
}

async function importedBytes(file: File) {
  try {
    return await fileBytes(file)
  } catch (error) {
    throw new Error(`“${file.name}” could not be read. Check that you can still open it, then import it again.`, {
      cause: error
    })
  }
}

/** Browsers word storage failures differently, and some give no message at all. */
function saveError(cause: unknown) {
  if (!(cause instanceof DOMException)) return cause ?? new Error('The workspace change could not be saved.')
  const message =
    cause.name === 'QuotaExceededError'
      ? 'There is no space left for this workspace. Permanently delete items from Trash or free space on this device, then try again.'
      : 'This browser could not save the change. Reload the page, then try again.'
  return new Error(message, { cause })
}

export async function readWorkspace() {
  const database = await connection()

  return new Promise<Entry[]>((resolve, reject) => {
    const request = database.transaction(storeName).objectStore(storeName).getAll()
    request.onsuccess = () => resolve((request.result as StoredEntry[]).map(restoreEntry))
    request.onerror = () => reject(request.error)
  })
}

/** Writes only the entries that the command changed. */
function saveChanges(store: IDBObjectStore, stored: StoredEntry[], command: Command, imported: Map<Blob, FileBytes>) {
  const entries = stored.map(restoreEntry)
  const result = applyCommand(entries, command)
  const previous = new Map(entries.map(entry => [entry.id, entry]))
  const storedFiles = new Map(stored.flatMap(entry => (entry.kind === 'file' ? [[entry.id, entry.data]] : [])))

  for (const entry of result.filter(item => previous.get(item.id) !== item)) {
    if (entry.kind === 'folder') {
      store.put(entry)
      continue
    }
    const data = imported.get(entry.data) ?? storedFiles.get(entry.id)
    if (!data) throw new Error('The file content could not be saved.')
    store.put({ ...entry, data })
  }

  const kept = new Set(result.map(entry => entry.id))
  for (const { id } of entries) if (!kept.has(id)) store.delete(id)
  return result
}

export async function changeWorkspace(command: Command) {
  const files = command.type === 'import' ? command.items.flatMap(({ file }) => file ?? []) : []
  const imported = new Map<Blob, FileBytes>(
    await Promise.all(files.map(async file => [file, await importedBytes(file)] as const))
  )
  const database = await connection()

  return new Promise<Entry[]>((resolve, reject) => {
    const transaction = database.transaction(storeName, 'readwrite')
    const store = transaction.objectStore(storeName)
    const request = store.getAll()
    let result: Entry[] = []
    let failure: unknown

    request.onsuccess = () => {
      try {
        result = saveChanges(store, request.result as StoredEntry[], command, imported)
      } catch (error) {
        failure = error
        transaction.abort()
      }
    }

    transaction.oncomplete = () => resolve(result)
    transaction.onabort = () => reject(saveError(failure ?? transaction.error))
  })
}
