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
  | Extract<Entry, { kind: 'folder' }>
  | (Omit<Extract<Entry, { kind: 'file' }>, 'data'> & { data: Blob | FileBytes })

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
            'Add your own files with Import files or drop them onto the file list.',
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

function openDatabase(initialEntries: StoredEntry[]): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1)

    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(storeName, { keyPath: 'id' })
      for (const entry of initialEntries) store.add(entry)
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('Close other File Manager tabs and try again.'))
  })
}

let databasePromise: Promise<IDBDatabase> | undefined

function connection() {
  if (!databasePromise) {
    databasePromise = (async () => {
      // Only a new store consumes these bytes. Subsequent reads reuse stored files.
      const palette = await fetch('/samples/studio-palette.png')
        .then(response => (response.ok ? response.blob() : null))
        .catch(() => null)
      // Store portable byte buffers. Existing workspaces can still contain blobs.
      const initialEntries = await Promise.all(
        starterEntries(palette).map(async entry =>
          entry.kind === 'file' ? { ...entry, data: await fileBytes(entry.data) } : entry
        )
      )
      const database = await openDatabase(initialEntries)
      database.onversionchange = () => {
        database.close()
        databasePromise = undefined
      }
      return database
    })().catch((error: unknown) => {
      databasePromise = undefined
      throw error
    })
  }
  return databasePromise
}

export async function readWorkspace() {
  const database = await connection()

  return new Promise<Entry[]>((resolve, reject) => {
    const request = database.transaction(storeName).objectStore(storeName).getAll()
    request.onsuccess = () => resolve((request.result as StoredEntry[]).map(restoreEntry))
    request.onerror = () => reject(request.error)
  })
}

export async function changeWorkspace(command: Command) {
  const database = await connection()
  const imported = new Map<Blob, FileBytes>()
  if (command.type === 'import') {
    for (const file of command.files) imported.set(file, await fileBytes(file))
  }

  return new Promise<Entry[]>((resolve, reject) => {
    const transaction = database.transaction(storeName, 'readwrite')
    const store = transaction.objectStore(storeName)
    const request = store.getAll()
    let result: Entry[] = []
    let failure: unknown

    request.onsuccess = () => {
      try {
        const stored = request.result as StoredEntry[]
        const entries = stored.map(restoreEntry)
        result = applyCommand(entries, command)
        const previous = new Map(entries.map(entry => [entry.id, entry]))
        const storedFiles = new Map(stored.flatMap(entry => (entry.kind === 'file' ? [[entry.id, entry.data]] : [])))
        for (const entry of result) {
          if (previous.get(entry.id) !== entry) {
            if (entry.kind === 'folder') {
              store.put(entry)
            } else {
              const data = imported.get(entry.data) ?? storedFiles.get(entry.id)
              if (!data) throw new Error('The file content could not be saved.')
              store.put({ ...entry, data })
            }
          }
          previous.delete(entry.id)
        }
        for (const removedId of previous.keys()) store.delete(removedId)
      } catch (error) {
        failure = error
        transaction.abort()
      }
    }

    transaction.oncomplete = () => resolve(result)
    transaction.onabort = () =>
      reject(failure ?? transaction.error ?? new Error('The workspace change could not be saved.'))
  })
}
