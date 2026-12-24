import Link from 'next/link'
import type { ReactNode } from 'react'

import ArchiveNotice from './archive-notice'
import Masthead from './masthead'

/** The layout of the pages around the workspace. */
export default function DocumentPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <ArchiveNotice />
      <Masthead />
      <main id="main-content" className="document-page" tabIndex={-1}>
        <h1>{title}</h1>
        {children}
      </main>
      <footer className="document-footer">
        <nav aria-label="Site">
          <Link href="/">Open the workspace</Link>
          <Link href="/about/">About</Link>
          <Link href="/terms/">Using File Manager</Link>
          <Link href="/privacy/">Privacy</Link>
        </nav>
      </footer>
    </>
  )
}
