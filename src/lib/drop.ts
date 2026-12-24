import type { ImportItem } from './files'

// Desktop systems add these to folders. Nobody means to import them.
const systemFiles = new Set(['.DS_Store', 'Thumbs.db', 'desktop.ini'])

function readBatch(reader: FileSystemDirectoryReader) {
  return new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject))
}

function readFile(entry: FileSystemFileEntry) {
  return new Promise<File>((resolve, reject) => entry.file(resolve, reject))
}

/** Browsers return a large folder in batches, and an empty batch ends it. */
async function readEntries(reader: FileSystemDirectoryReader): Promise<FileSystemEntry[]> {
  const batch = await readBatch(reader)
  return batch.length > 0 ? [...batch, ...(await readEntries(reader))] : batch
}

async function readFolder(folder: FileSystemDirectoryEntry, parents: string[]): Promise<ImportItem[]> {
  const folders = [...parents, folder.name]
  const entries = await readEntries(folder.createReader())
  const items = await Promise.all(
    entries
      .filter(entry => !systemFiles.has(entry.name))
      .map(async entry =>
        entry.isDirectory
          ? readFolder(entry as FileSystemDirectoryEntry, folders)
          : [{ file: await readFile(entry as FileSystemFileEntry), folders }]
      )
  )
  return [{ file: null, folders }, ...items.flat()]
}

/** Lists dropped files, and everything inside dropped folders. */
export async function droppedItems(transfer: DataTransfer): Promise<ImportItem[]> {
  // The browser empties the transfer when the drop event ends, so read every entry before waiting.
  const dropped = Array.from(transfer.items, item => ({ entry: item.webkitGetAsEntry(), file: item.getAsFile() }))
  const items = await Promise.all(
    dropped.map(({ entry, file }) => {
      if (entry?.isDirectory) return readFolder(entry as FileSystemDirectoryEntry, [])
      return file ? [{ file, folders: [] }] : []
    })
  )
  return items.flat()
}
