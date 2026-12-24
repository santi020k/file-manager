import { expect, type Page, test } from '@playwright/test'
import { auditBuiltSite } from '@santi020k/site/verify'

import { site } from '../../src/site'
import { chooseAction, item, openWorkspace } from './helpers'

const pages = ['/about/', '/terms/', '/privacy/']

function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}

function collectErrors(page: Page) {
  const errors: string[] = []
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', error => errors.push(error.message))
  return errors
}

test('the export has working links, valid headers, and a 404 page that search engines skip', async () => {
  const { findings } = await auditBuiltSite({
    distDir: 'out',
    requiredRoutes: ['/', ...pages, '/404.html'],
    siteUrl: String(site.options.siteUrl),
    // Next.js writes sitemap.xml, and `santi-og audit` checks its coverage.
    checkSitemapCoverage: false,
    requireSitemap: false
  })
  expect(findings).toEqual([])
})

test('the workspace loads without errors under the production headers', async ({ page }) => {
  const errors = collectErrors(page)
  await openWorkspace(page)
  await page.getByRole('button', { name: /^Studio palette\.png/ }).click()
  await expect(page.getByRole('dialog').getByRole('img')).toBeVisible()
  expect(errors).toEqual([])
})

test('pages ask Cloudflare not to add its analytics script', async ({ request }) => {
  const responses = await Promise.all(['/', '/about/', '/privacy/', '/terms/'].map(path => request.get(path)))
  const policies = responses.map(response => response.headers()['cache-control'])

  expect(policies).toEqual(responses.map(() => 'public, max-age=0, must-revalidate, no-transform'))
})

test('an unknown address gets the 404 page', async ({ page }) => {
  const response = await page.goto('/missing/')
  expect(response?.status()).toBe(404)
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible()
})

for (const path of pages) {
  test(`${path} loads without errors and fits every width`, async ({ page }) => {
    const errors = collectErrors(page)
    await page.setViewportSize({ width: 320, height: 800 })
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(await overflow(page)).toBe(0)
    expect(errors).toEqual([])
  })
}

for (const width of [320, 360, 412, 768, 1440]) {
  test(`the files appear without moving the page at ${width} pixels`, async ({ page }) => {
    const files = page.getByRole('region', { name: 'Workspace contents' })
    await page.setViewportSize({ width, height: 800 })
    // Without its scripts, the page stays as it is before the files load.
    await page.route('**/*.js', route => route.abort())
    await page.goto('/')
    await expect(page.getByText('Loading files…')).toBeVisible()
    const before = await files.boundingBox()
    await page.unroute('**/*.js')

    await openWorkspace(page)
    expect((await files.boundingBox())?.y).toBe(before?.y)
  })
}

for (const width of [320, 360, 768, 1440]) {
  test(`the workspace never scrolls sideways at ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await openWorkspace(page)
    expect(await overflow(page)).toBe(0)

    await chooseAction(page, 'Workspace guide.md', 'Rename')
    await page.getByLabel('Name', { exact: true }).fill(`${'a-very-long-file-name-'.repeat(8)}.md`)
    await page.getByRole('button', { name: 'Save name' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    expect(await overflow(page)).toBe(0)
    await page.getByRole('button', { name: 'List view' }).click()
    expect(await overflow(page)).toBe(0)
  })

  // The menu has to stay inside the window next to either edge.
  for (const name of ['Workspace guide.md', 'Studio palette.png', 'Launch checklist.csv']) {
    test(`the menu of ${name} stays inside a window of ${width} pixels`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await openWorkspace(page)
      await item(page, name).click()
      const box = await page.getByRole('menu').boundingBox()
      expect(box?.x).toBeGreaterThanOrEqual(0)
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width)
    })
  }
}

test('controls are at least 44 pixels tall on touch screens', async ({ page, isMobile }) => {
  const smallest = isMobile ? 43.5 : 24
  await openWorkspace(page)
  await item(page, 'Workspace guide.md').click()
  await expect(page.getByRole('menuitem', { name: 'Download' })).toBeFocused()
  // The menu grows to its full size as it opens, so measure it after that.
  await page.evaluate(() => Promise.all(document.getAnimations().map(animation => animation.finished)))

  const small = await page
    .locator('button:visible, input:visible, select:visible, .workspace-footer a')
    .evaluateAll(
      (controls, size) =>
        controls.filter(control => control.getBoundingClientRect().height < size).map(control => control.outerHTML),
      smallest
    )
  expect(small).toEqual([])
})
