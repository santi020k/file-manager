import type { MetadataRoute } from 'next'

import { pages, site } from '../site'

export const dynamic = 'force-static'

export default function sitemap(): MetadataRoute.Sitemap {
  return pages.map(page => ({ url: new URL(page.pathname, site.options.siteUrl).href }))
}
