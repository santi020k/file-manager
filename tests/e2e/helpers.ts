import { expect, type Page } from '@playwright/test'

export async function openWorkspace(page: Page) {
  await page.goto('/')
  await expect(page.getByRole('button', { name: /^Workspace guide\.md/ })).toBeVisible()
}

export function item(page: Page, name: string) {
  return page.getByRole('button', { name: `Actions for ${name}`, exact: true })
}

export async function chooseAction(page: Page, name: string, action: string) {
  await item(page, name).click()
  await page.getByRole('menuitem', { name: action, exact: true }).click()
}

export async function importFiles(page: Page, ...files: { name: string; mimeType: string; content: string }[]) {
  await page
    .locator('input[type="file"]')
    .setInputFiles(files.map(({ name, mimeType, content }) => ({ name, mimeType, buffer: Buffer.from(content) })))
}
