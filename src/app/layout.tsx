import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import './globals.css'

export const metadata: Metadata = {
  title: 'File Manager',
  description:
    'An archived technical-test project with a browser-local demo for organizing, previewing, and downloading files.',
  applicationName: 'File Manager',
  icons: { icon: { url: '/assets/logos/document-stack.svg', type: 'image/svg+xml' } }
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
