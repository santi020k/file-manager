import { JsonLd } from '@santi020k/og/react'
import Link from 'next/link'

import ArchiveNotice from '../../components/archive-notice'
import { site, terms } from '../../site'

export const metadata = site.next(terms)

export default function Terms() {
  return (
    <>
      <JsonLd page={terms} site={site.options} />
      <ArchiveNotice />
      <main className="document-page">
        <Link href="/">← Back to File Manager</Link>
        <h1>Using File Manager</h1>
        <p>
          The public workspace includes sample files you can explore. Use Import files to add your own files or create
          folders to organize them.
        </p>
        <p>
          Keep an external copy of important files. Browser storage can be cleared by you or your browser, and your
          workspace is specific to this browser and device.
        </p>
        <p>
          See how the workspace stores and removes files in the <Link href="/privacy/">privacy notes</Link>.
        </p>
      </main>
    </>
  )
}
