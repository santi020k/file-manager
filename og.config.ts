import { definePresetConfig } from '@santi020k/og/presets'

import { home, privacy, site, terms } from './src/site.ts'

const logo = 'public/assets/logos/document-stack.svg'

// `pnpm og` writes the cards to public/og, the icons to public/icons, and their hashes to .og-cache.json.
// Commit all three: `santi-og check` fails when an image is missing or older than this file or src/site.ts.
export default definePresetConfig({
  outputDirectory: 'public/og',
  cards: [
    site.card(home, {
      data: page => ({
        title: page.title,
        description: 'A browser-local workspace for everyday files. No account needed.',
        badge: 'Archived demo',
        variant: 'screenshot',
        image: 'docs/assets/workspace.png',
        address: 'file.santi020k.com'
      })
    }),
    site.card(privacy, {
      data: () => ({
        title: 'Privacy',
        description: 'Your files, names, and folders stay in this browser.',
        badge: 'Notes'
      })
    }),
    site.card(terms, {
      data: page => ({
        title: page.title,
        description: 'Sample files to explore, in a workspace that lives in your browser.',
        badge: 'Notes'
      })
    })
  ],
  preset: {
    brand: { name: 'File Manager', domain: 'file.santi020k.com', logo },
    theme: 'forest',
    variant: 'product'
  },
  icons: { source: logo, outputDirectory: 'public/icons', background: '#ffffff' }
})
