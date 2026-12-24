import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'

import { chooseAction, item, openWorkspace } from './helpers'

/** Lists each broken rule and the elements that break it. */
async function violations(page: Page) {
  // Read colors after the menus and dialogs finish their transitions.
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map(animation => animation.finished)))
  const results = await new AxeBuilder({ page }).analyze()
  return results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) }))
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`every workspace state passes axe in ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await openWorkspace(page)
    expect(await violations(page)).toEqual([])

    await item(page, 'Studio palette.png').click()
    await expect(page.getByRole('menu')).toBeVisible()
    expect(await violations(page)).toEqual([])
    await page.keyboard.press('Escape')

    await page.getByRole('button', { name: /^Workspace guide\.md/ }).click()
    expect(await violations(page)).toEqual([])
    await page.keyboard.press('Escape')

    await chooseAction(page, 'Launch checklist.csv', 'Move')
    expect(await violations(page)).toEqual([])
    await page.keyboard.press('Escape')

    await chooseAction(page, 'Launch checklist.csv', 'Move to Trash')
    await page.getByRole('button', { name: 'List view' }).click()
    expect(await violations(page)).toEqual([])

    await page.getByRole('button', { name: 'Trash', exact: true }).click()
    expect(await violations(page)).toEqual([])
    await chooseAction(page, 'Launch checklist.csv', 'Delete permanently')
    expect(await violations(page)).toEqual([])
  })

  for (const path of ['/about/', '/terms/', '/privacy/', '/missing/']) {
    test(`${path} passes axe in ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await page.goto(path)
      expect(await violations(page)).toEqual([])
    })
  }
}

test('the keyboard reaches every step and never loses its place', async ({ page, browserName }) => {
  await openWorkspace(page)
  // Safari leaves links out of the Tab order by default.
  if (browserName === 'chromium') {
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: 'Skip to files' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('#main-content')).toBeFocused()
  }

  const actions = item(page, 'Workspace guide.md')
  await actions.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menuitem', { name: 'Download' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('menuitem', { name: 'Rename' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(actions).toBeFocused()

  await page.keyboard.press('Enter')
  await expect(page.getByRole('menuitem', { name: 'Download' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('menuitem', { name: 'Rename' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Name', { exact: true })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(actions).toBeFocused()

  await page.keyboard.press('Enter')
  await expect(page.getByRole('menuitem', { name: 'Download' })).toBeFocused()
  await page.keyboard.press('End')
  await expect(page.getByRole('menuitem', { name: 'Move to Trash' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(actions).toBeHidden()
  await expect(page.locator('#main-content')).toBeFocused()

  await page.keyboard.press('ControlOrMeta+K')
  await expect(page.getByRole('searchbox', { name: 'Search files' })).toBeFocused()
})

for (const key of ['Enter', 'Space', 'ArrowDown']) {
  test(`${key} opens the actions menu and a quick arrow key moves on`, async ({ page }) => {
    await openWorkspace(page)
    const actions = item(page, 'Workspace guide.md')
    await actions.focus()
    await page.keyboard.press(key)
    await expect(page.getByRole('menuitem', { name: 'Download' })).toBeFocused()
    await page.keyboard.press('ArrowDown')
    // Let timers from opening the menu run, because one of them used to focus Download again.
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve)))
    await expect(page.getByRole('menuitem', { name: 'Rename' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(actions).toBeFocused()
  })
}

test('a cancelled dialog leaves the focus in a menu that opens right after it', async ({ page }) => {
  await openWorkspace(page)
  await chooseAction(page, 'Workspace guide.md', 'Rename')
  await expect(page.getByLabel('Name', { exact: true })).toBeFocused()
  await page.keyboard.press('Escape')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.getByRole('menuitem', { name: 'Download' })).toBeFocused()
})
