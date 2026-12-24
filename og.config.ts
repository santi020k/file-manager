import { definePresetConfig } from '@santi020k/og/presets'

import { about, home, privacy, site, terms } from './src/site.ts'

const logo = 'public/assets/logos/document-stack.svg'

// `pnpm og` writes the cards to public/og, the icons to public/icons, and their hashes to .og-cache.json.
// Commit all three: `santi-og check` fails when an image is missing or older than this file or src/site.ts.
export default definePresetConfig({
  outputDirectory: 'public/og',
  cards: [
    site.card(home, {
      data: () => ({
        title: 'File Manager',
        description: 'A browser-local workspace for everyday files. No account needed.',
        badge: 'Archived demo',
        variant: 'screenshot',
        image: 'docs/assets/workspace.png',
        address: 'file.santi020k.com'
      })
    }),
    site.card(about, {
      data: page => ({
        title: page.title,
        description: 'A 2024 technical test, rebuilt to run entirely in the browser.',
        badge: 'Archived project'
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
  icons: {
    source: logo,
    outputDirectory: 'public/icons',
    background: '#ffffff',
    manifest: {
      name: 'File Manager',
      shortName: 'Files',
      description: 'A browser-local workspace for everyday files.',
      id: '/',
      lang: 'en',
      startUrl: '/',
      scope: '/',
      themeColor: '#f0f5f3',
      backgroundColor: '#f0f5f3'
    }
  }
})
