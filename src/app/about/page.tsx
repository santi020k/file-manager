import { JsonLd } from '@santi020k/og/react'
import Link from 'next/link'

import DocumentPage from '../../components/document-page'
import { about, site } from '../../site'

export const metadata = site.next(about)

export default function About() {
  return (
    <>
      <JsonLd page={about} site={site.options} />
      <DocumentPage title="About File Manager">
        <p>
          I built the first File Manager in March 2024 for a technical test: an interface for picking files from cloud
          storage services and moving them between services. For the archive, I rebuilt it as a workspace that runs
          entirely in your browser.
        </p>
        <Link href="/" className="ui-button ui-button--default ui-button--default-size document-action">
          Open the workspace
        </Link>
        <h2>What still works</h2>
        <ul>
          <li>Import files from your device, or drop in files and whole folders.</li>
          <li>Create folders, and rename, move, star, sort, and search what is in them.</li>
          <li>Preview text and common image formats, and download any file again.</li>
          <li>Restore items from Trash until you permanently delete them.</li>
        </ul>
        <h2>What is gone</h2>
        <p>
          Sign-in and the cloud storage prototype were removed. Nothing you add here is uploaded, backed up, or synced
          to your other devices.
        </p>
        <h2>Project status</h2>
        <p>
          File Manager is archived. The demo stays online, but it gets no new features or support, and it has no
          successor. My current work is at <a href="https://santi020k.com/projects/">santi020k.com</a>.
        </p>
        <p>
          The <a href="https://github.com/santi020k/file-manager">source code</a> and the{' '}
          <a href="https://github.com/santi020k/file-manager/tree/4412804">original 2024 prototype</a> are on GitHub.
        </p>
      </DocumentPage>
    </>
  )
}
