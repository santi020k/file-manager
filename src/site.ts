import { softwareApplicationSchema } from '@santi020k/og/schema'
import { defineSite } from '@santi020k/og/site'

const siteUrl = 'https://file.santi020k.com'

// One definition per page feeds the Next.js metadata, the JSON-LD, and the social cards in og.config.ts.
export const site = defineSite({
  siteUrl,
  siteName: 'File Manager',
  locale: 'en_US',
  publicImagePath: '/og',
  icons: { publicPath: '/icons/' },
  manifest: '/icons/site.webmanifest',
  colorScheme: 'light dark',
  themeColor: { light: '#f0f5f3', dark: '#101916' },
  jsonLd: { publisher: { name: 'Santiago Molina', type: 'Person', url: 'https://santi020k.com/' } }
})

const card = { width: 1200, height: 630 }

const homeDescription =
  'Organize, preview, and download files in a workspace that stays in your browser. An archived 2024 technical test with a working demo.'

export const home = site.page({
  pathname: '/',
  title: 'File Manager: a file workspace in your browser',
  description: homeDescription,
  image: { ...card, output: 'home.webp', alt: 'File Manager: a browser-local workspace for everyday files' },
  jsonLd: {
    nodes: [
      softwareApplicationSchema(
        {
          id: `${siteUrl}/#app`,
          name: 'File Manager',
          url: `${siteUrl}/`,
          description: homeDescription,
          applicationCategory: 'UtilitiesApplication',
          operatingSystem: 'Any device with a modern web browser',
          isAccessibleForFree: true
        },
        { '@type': 'WebApplication' }
      )
    ]
  }
})

export const about = site.page({
  pathname: '/about/',
  title: 'About File Manager',
  description:
    'Why File Manager was built in 2024, what the archived demo can still do, what was removed, and where to find the source code.',
  image: { ...card, output: 'about.webp', alt: 'About File Manager: a 2024 technical test, kept as a working demo' }
})

export const terms = site.page({
  pathname: '/terms/',
  title: 'Using File Manager',
  description:
    'What the public File Manager workspace includes, and why to keep copies of important files outside browser storage.',
  image: { ...card, output: 'terms.webp', alt: 'Using File Manager: sample files and a browser-local workspace' }
})

export const privacy = site.page({
  pathname: '/privacy/',
  title: 'Privacy | File Manager',
  description:
    'File Manager keeps imported files, names, and folders in this browser. Learn how Trash and clearing site data remove them.',
  image: { ...card, output: 'privacy.webp', alt: 'File Manager privacy notes: files stay in this browser' }
})

export const pages = [home, about, terms, privacy]
