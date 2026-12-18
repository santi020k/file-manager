import { JsonLd } from '@santi020k/og/react'
import Link from 'next/link'

import ArchiveNotice from '../../components/archive-notice'
import { privacy, site } from '../../site'

export const metadata = site.next(privacy)

export default function Privacy() {
  return (
    <>
      <JsonLd page={privacy} site={site.options} />
      <ArchiveNotice />
      <main className="document-page">
        <Link href="/">← Back to File Manager</Link>
        <h1>Privacy</h1>
        <p>
          File Manager keeps your imported files, file names, and folder structure in browser storage on this device.
          The app does not send file contents to a server.
        </p>
        <p>
          Your workspace belongs to this browser profile and site address. Clearing site data removes it. Download a
          copy of any file you want to keep elsewhere.
        </p>
        <p>
          Moving a file to Trash keeps the file in browser storage so you can restore it. Permanently deleting it
          removes it from the workspace.
        </p>
      </main>
    </>
  )
}
