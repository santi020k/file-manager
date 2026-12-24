import { defineAuditConfig } from '@santi020k/og/audit/config'
import { standardAuditRules } from '@santi020k/og/audit/rules'

// `santi-og audit` reads this after `pnpm build` writes the static export to out/.
export default defineAuditConfig({
  directory: 'out',
  siteUrl: 'https://file.santi020k.com',
  maxImageBytes: 300_000,
  launch: {
    requiredRoutes: ['/', '/about/', '/privacy/', '/terms/'],
    maxTitleLength: 60,
    maxDescriptionLength: 160,
    requireUniqueDescriptions: true
  },
  failOnWarnings: true,
  ...standardAuditRules({ sitemap: { reportOrphans: true } })
})
