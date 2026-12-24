import { expect, test } from '@playwright/test'

import { chooseAction, importFiles, item, openWorkspace } from './helpers'

test('opens a workspace saved by an earlier version without changing it', async ({ page }) => {
  // Any page of the site can write to its storage. This one does not open the workspace.
  await page.goto('/privacy/')
  await page.evaluate(async () => {
    const common = { parentId: null, updatedAt: Date.UTC(2026, 11, 13), starred: false, trashedAt: null }
    const text = new TextEncoder().encode('Written before the update')
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('file-manager-workspace', 1)
      request.onerror = () => reject(request.error)
      request.onupgradeneeded = () => {
        const store = request.result.createObjectStore('entries', { keyPath: 'id' })
        store.add({ ...common, id: 'work', kind: 'folder', name: 'My work' })
        store.add({
          ...common,
          id: 'letter',
          kind: 'file',
          parentId: 'work',
          name: 'Letter.txt',
          starred: true,
          data: { bytes: text.buffer, type: 'text/plain' }
        })
        store.add({ ...common, id: 'old', kind: 'folder', name: 'Old', trashedAt: Date.UTC(2026, 11, 14) })
      }
      request.onsuccess = () => {
        request.result.close()
        resolve()
      }
    })
  })

  await page.goto('/')
  await expect(item(page, 'My work')).toBeVisible()
  await expect(item(page, 'Workspace guide.md')).toBeHidden()
  await page.getByRole('button', { name: 'Starred', exact: true }).click()
  await page.getByRole('button', { name: /^Letter\.txt/ }).click()
  await expect(page.getByRole('dialog')).toContainText('Written before the update')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Trash', exact: true }).click()
  await expect(item(page, 'Old')).toBeVisible()
})

test('explains a full disk and keeps the workspace as it was', async ({ page }) => {
  await openWorkspace(page)
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('Encountered full disk while opening backing store', 'QuotaExceededError')
    }
  })
  await importFiles(page, { name: 'Large.bin', mimeType: 'application/octet-stream', content: 'data' })

  await expect(page.getByRole('alert').filter({ hasText: 'There is no space left for this workspace.' })).toBeVisible()
  await expect(item(page, 'Large.bin')).toBeHidden()
  await expect(item(page, 'Workspace guide.md')).toBeVisible()
})

test('explains when the browser blocks storage', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('The operation is insecure.', 'SecurityError')
    }
  })
  await page.goto('/')

  await expect(page.getByRole('alert').filter({ hasText: 'Could not open browser storage.' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Import files' })).toBeDisabled()
})

test('shows a change in every open tab', async ({ page, context }) => {
  await openWorkspace(page)
  const second = await context.newPage()
  await openWorkspace(second)
  await chooseAction(page, 'Design files', 'Move to Trash')

  await expect(item(second, 'Design files')).toBeHidden()
})
