import { defineSite } from '@santi020k/og/site'

// One definition per page feeds the Next.js metadata, the JSON-LD, and the social cards in og.config.ts.
export const site = defineSite({
  siteUrl: 'https://file.santi020k.com',
  siteName: 'File Manager',
  locale: 'en_US',
  publicImagePath: '/og',
  icons: { publicPath: '/icons/' },
  themeColor: '#f0f5f3',
  jsonLd: { publisher: { name: 'Santiago Molina', type: 'Person', url: 'https://santi020k.com/' } }
})

const card = { width: 1200, height: 630 }

export const home = site.page({
  pathname: '/',
  title: 'File Manager',
  description:
    'An archived technical-test project with a browser-local demo for organizing, previewing, and downloading files.',
  image: { ...card, output: 'home.webp', alt: 'File Manager: a browser-local workspace for everyday files' }
})

export const privacy = site.page({
  pathname: '/privacy/',
  title: 'Privacy | File Manager',
  description:
    'File Manager keeps imported files, names, and folders in this browser. Learn how Trash and clearing site data remove them.',
  image: { ...card, output: 'privacy.webp', alt: 'File Manager privacy notes: files stay in this browser' }
})

export const terms = site.page({
  pathname: '/terms/',
  title: 'Using File Manager',
  description:
    'What the public File Manager workspace includes, and why to keep copies of important files outside browser storage.',
  image: { ...card, output: 'terms.webp', alt: 'Using File Manager: sample files and a browser-local workspace' }
})

export const pages = [home, privacy, terms]
