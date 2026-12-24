import { JsonLd } from '@santi020k/og/react'
import Link from 'next/link'

import DocumentPage from '../../components/document-page'
import { site, terms } from '../../site'

export const metadata = site.next(terms)

export default function Terms() {
  return (
    <>
      <JsonLd page={terms} site={site.options} />
      <DocumentPage title="Using File Manager">
        <p>
          The public workspace includes sample files you can explore. Use Import files to add your own files, or drop
          files and folders onto the list. Create folders to organize them.
        </p>
        <p>
          Keep an external copy of important files. Browser storage can be cleared by you or your browser, and your
          workspace is specific to this browser and device.
        </p>
        <p>
          This is an archived demo, provided as it is and without support. Read{' '}
          <Link href="/about/">about the project</Link>, or see how the workspace stores and removes files in the{' '}
          <Link href="/privacy/">privacy notes</Link>.
        </p>
      </DocumentPage>
    </>
  )
}
