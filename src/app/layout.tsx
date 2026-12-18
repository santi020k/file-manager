import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'

import { home, site } from '../site'

import './globals.css'

export const metadata: Metadata = {
  ...site.next(home),
  metadataBase: new URL(site.options.siteUrl),
  applicationName: 'File Manager'
}

export const viewport: Viewport = site.nextViewport()

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
