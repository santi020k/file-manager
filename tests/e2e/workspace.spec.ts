import { readFile } from 'node:fs/promises'

import { expect, test } from '@playwright/test'

import { chooseAction, importFiles, item, openWorkspace } from './helpers'

test.beforeEach(async ({ page }) => {
  await openWorkspace(page)
})

test('starts with sample files and folders', async ({ page }) => {
  await expect(page.getByRole('list', { name: 'Folders' }).getByRole('listitem')).toHaveCount(3)
  await expect(page.getByRole('list', { name: 'File gallery' }).getByRole('listitem')).toHaveCount(3)

  await page.getByRole('button', { name: /^Project notes/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Project notes' })).toBeVisible()
  await expect(item(page, 'Project brief.txt')).toBeVisible()
  await page.getByRole('navigation', { name: 'Folder path' }).getByRole('button', { name: 'Workspace' }).click()
  await expect(item(page, 'Workspace guide.md')).toBeVisible()
})

test('imports files, numbers repeated names, and keeps them after a reload', async ({ page }) => {
  await importFiles(
    page,
    { name: 'Report.txt', mimeType: 'text/plain', content: 'First version' },
    { name: 'Report.txt', mimeType: 'text/plain', content: 'Second version' }
  )
  await expect(page.getByRole('status')).toHaveText('Files imported.')
  await expect(item(page, 'Report.txt')).toBeVisible()

  await page.reload()
  await page.getByRole('button', { name: /^Report \(2\)\.txt/ }).click()
  await expect(page.getByRole('dialog', { name: 'Report (2).txt' })).toContainText('Second version')
})

test('imports files dropped anywhere on the page', async ({ page }) => {
  await page.getByRole('button', { name: /^Design files/ }).click()
  await page.getByRole('heading', { level: 1 }).evaluate(target => {
    const dataTransfer = new DataTransfer()
    dataTransfer.items.add(new File(['Dropped'], 'Dropped.txt', { type: 'text/plain' }))
    for (const type of ['dragover', 'drop']) {
      target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }))
    }
  })
  await expect(item(page, 'Dropped.txt')).toBeVisible()
  await expect(page.getByText('Drop files or folders to import them')).toBeHidden()
})

test('downloads the file that was imported', async ({ page }) => {
  await importFiles(page, { name: 'Notes.md', mimeType: 'text/markdown', content: '# Kept exactly\n\nñ → 文件' })
  const downloading = page.waitForEvent('download')
  await chooseAction(page, 'Notes.md', 'Download')
  const download = await downloading

  expect(download.suggestedFilename()).toBe('Notes.md')
  expect(await readFile(await download.path(), 'utf8')).toBe('# Kept exactly\n\nñ → 文件')
})

test('previews text and images, and explains files it cannot show', async ({ page }) => {
  await importFiles(
    page,
    { name: 'Archive.zip', mimeType: 'application/zip', content: 'PK' },
    { name: 'Broken.png', mimeType: 'image/png', content: 'not an image' }
  )

  await page.getByRole('button', { name: /^Studio palette\.png/ }).click()
  await expect(page.getByRole('dialog').getByRole('img', { name: 'Studio palette.png' })).toBeVisible()
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: /^Archive\.zip/ }).click()
  await expect(page.getByRole('dialog')).toContainText('No preview for this type of file.')
  await page.getByRole('button', { name: 'Close dialog' }).click()

  await page.getByRole('button', { name: /^Broken\.png/ }).click()
  await expect(page.getByRole('dialog')).toContainText('This file could not be previewed.')
})

test('creates, renames, moves, and stars items', async ({ page }) => {
  await page.getByRole('button', { name: 'New folder' }).click()
  await page.getByLabel('Folder name').fill('Design files')
  await page.getByRole('button', { name: 'Create folder' }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toHaveText('That name is already in use in this folder.')
  await page.getByLabel('Folder name').fill('Archive')
  await page.getByRole('button', { name: 'Create folder' }).click()

  await chooseAction(page, 'Launch checklist.csv', 'Rename')
  await page.getByLabel('Name', { exact: true }).fill('Launch.csv')
  await page.getByRole('button', { name: 'Save name' }).click()

  await chooseAction(page, 'Launch.csv', 'Move')
  await page.getByLabel('Destination').selectOption('Archive')
  await page.getByRole('button', { name: 'Move here' }).click()
  await expect(item(page, 'Launch.csv')).toBeHidden()

  await page.getByRole('button', { name: /^Archive/ }).click()
  await chooseAction(page, 'Launch.csv', 'Star')
  await page.getByRole('button', { name: 'Starred', exact: true }).click()
  await expect(item(page, 'Launch.csv')).toBeVisible()
  await expect(item(page, 'Workspace guide.md')).toBeVisible()
})

test('moves items to Trash, restores them, and deletes them for good', async ({ page }) => {
  await chooseAction(page, 'Project notes', 'Move to Trash')
  await chooseAction(page, 'Launch checklist.csv', 'Move to Trash')
  await page.getByRole('button', { name: 'Trash', exact: true }).click()
  await chooseAction(page, 'Project notes', 'Restore')

  await chooseAction(page, 'Launch checklist.csv', 'Delete permanently')
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  await expect(item(page, 'Launch checklist.csv')).toBeFocused()
  await chooseAction(page, 'Launch checklist.csv', 'Delete permanently')
  await page.getByRole('dialog').getByRole('button', { name: 'Delete permanently' }).click()
  await expect(page.getByText('Trash is empty')).toBeVisible()
  await expect(page.locator('#main-content')).toBeFocused()

  await page.getByRole('button', { name: 'All files', exact: true }).click()
  await page.getByRole('button', { name: /^Project notes/ }).click()
  await expect(item(page, 'Project brief.txt')).toBeVisible()
})

test('searches inside folders and sorts the list', async ({ page }) => {
  await page.getByRole('searchbox', { name: 'Search files' }).fill('BRIEF')
  await expect(page.getByRole('heading', { level: 1, name: 'Search results' })).toBeVisible()
  await expect(item(page, 'Project brief.txt')).toBeVisible()
  await page.getByRole('searchbox', { name: 'Search files' }).fill('nothing here')
  await expect(page.getByText('No matching files')).toBeVisible()
  await page.getByRole('searchbox', { name: 'Search files' }).clear()

  await page.getByRole('button', { name: 'List view' }).click()
  await page.getByRole('button', { name: 'Name', exact: true }).click()
  await expect(page.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'ascending')
  await expect(page.locator('.file-name')).toContainText([
    'Design files',
    'Project notes',
    'Reference media',
    'Launch checklist.csv',
    'Studio palette.png',
    'Workspace guide.md'
  ])
})
