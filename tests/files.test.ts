import assert from 'node:assert/strict'
import test from 'node:test'

import { applyCommand, type Entry, entryPath, isVisible } from '../src/lib/files.ts'

const index = (entries: Entry[]) => new Map(entries.map(entry => [entry.id, entry]))

function folder(id: string, name: string, parentId: string | null = null): Entry {
  return { id, name, parentId, updatedAt: 0, starred: false, trashedAt: null, kind: 'folder' }
}

test('imports file content and gives same-name files distinct names', async () => {
  const entries = applyCommand(
    [folder('a', 'Sources')],
    {
      type: 'import',
      parentId: 'a',
      items: [
        { file: new File(['alpha'], 'Note.txt', { type: 'text/plain' }), folders: [] },
        { file: new File(['beta'], 'note.txt', { type: 'text/plain' }), folders: [] }
      ]
    },
    123
  )

  const files = entries.filter(entry => entry.kind === 'file')
  assert.deepEqual(
    files.map(entry => entry.name),
    ['Note.txt', 'note (2).txt']
  )
  assert.deepEqual(
    files.map(entry => entry.parentId),
    ['a', 'a']
  )
  assert.deepEqual(await Promise.all(files.map(entry => entry.data.text())), ['alpha', 'beta'])
})

test('rejects moves into a descendant and invalid or duplicate names', () => {
  const entries = [folder('a', 'Sources'), folder('b', 'Photos', 'a'), folder('c', 'Other')]

  assert.throws(() => applyCommand(entries, { type: 'move', id: 'a', parentId: 'b' }), /outside this item/)
  assert.throws(() => applyCommand(entries, { type: 'rename', id: 'a', name: 'other' }), /already in use/)
  assert.throws(() => applyCommand(entries, { type: 'create', parentId: null, name: '../bad' }), /without slashes/)

  const moved = applyCommand(entries, { type: 'move', id: 'b', parentId: 'c' })
  assert.deepEqual(
    entryPath('b', index(moved)).map(entry => entry.name),
    ['Other', 'Photos']
  )
})

test('trash hides descendants and restoring a folder preserves its contents', () => {
  const entries = [folder('a', 'Sources'), folder('b', 'Photos', 'a')]
  const trashed = applyCommand(entries, { type: 'trash', id: 'a' }, 100)

  assert.equal(isVisible(trashed[1], index(trashed)), false)
  const occupied = applyCommand(trashed, { type: 'create', parentId: null, name: 'Sources' }, 110)
  const restored = applyCommand(occupied, { type: 'restore', id: 'a' }, 120)

  assert.deepEqual(
    entryPath('b', index(restored)).map(entry => entry.name),
    ['Sources (2)', 'Photos']
  )
  assert.equal(isVisible(restored[1], index(restored)), true)
  assert.throws(() => applyCommand(restored, { type: 'delete', id: 'a' }), /no longer in Trash/)
  assert.deepEqual(applyCommand(trashed, { type: 'delete', id: 'a' }), [])
})

test('restoring into a missing parent returns a file to the workspace root', () => {
  const entries = applyCommand([folder('a', 'Sources'), folder('b', 'Photos', 'a')], { type: 'trash', id: 'b' })
  const unavailable = applyCommand(entries, { type: 'trash', id: 'a' })
  const restored = applyCommand(unavailable, { type: 'restore', id: 'b' })
  assert.equal(restored[1].parentId, null)
  assert.equal(isVisible(restored[1], index(restored)), true)
})

test('imports dropped folders with their structure beside a folder of the same name', () => {
  const file = new File(['beach'], 'Beach.jpg', { type: 'image/jpeg' })
  const entries = applyCommand([folder('a', 'Photos')], {
    type: 'import',
    parentId: null,
    items: [
      { file: null, folders: ['Photos'] },
      { file: null, folders: ['Photos', 'Empty'] },
      { file, folders: ['Photos', 'Trips'] },
      { file, folders: ['Photos'] }
    ]
  })

  const paths = entries.map(entry =>
    entryPath(entry.id, index(entries))
      .map(parent => parent.name)
      .join('/')
  )
  assert.deepEqual(paths, [
    'Photos',
    'Photos (2)',
    'Photos (2)/Empty',
    'Photos (2)/Trips',
    'Photos (2)/Trips/Beach.jpg',
    'Photos (2)/Beach.jpg'
  ])
})

test('cleans names from other systems instead of rejecting the import', () => {
  const names = ['Call 10:30.txt', '..', `${'long'.repeat(80)}.txt`]
  const entries = applyCommand([], {
    type: 'import',
    parentId: null,
    items: names.map(name => ({ file: new File([''], name), folders: [] }))
  })

  assert.deepEqual(
    entries.map(entry => entry.name),
    ['Call 10-30.txt', 'Untitled', `${'long'.repeat(63).slice(0, 251)}.txt`]
  )
})

test('deleting a folder keeps items that were moved to Trash on their own', () => {
  const entries = [
    folder('a', 'Sources'),
    folder('b', 'Photos', 'a'),
    folder('c', 'Drafts', 'a'),
    folder('d', 'Old', 'c')
  ]
  const trashed = applyCommand(applyCommand(entries, { type: 'trash', id: 'c' }), { type: 'trash', id: 'a' })
  const remaining = applyCommand(trashed, { type: 'delete', id: 'a' })

  assert.deepEqual(
    remaining.map(entry => entry.name),
    ['Drafts', 'Old']
  )
  const restored = applyCommand(remaining, { type: 'restore', id: 'c' })
  assert.deepEqual(
    entryPath('d', index(restored)).map(entry => entry.name),
    ['Drafts', 'Old']
  )
})
