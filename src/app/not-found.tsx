import type { Metadata } from 'next'
import Link from 'next/link'

import DocumentPage from '../components/document-page'

export const metadata: Metadata = {
  title: 'Page not found | File Manager',
  description: 'This address does not match a page on File Manager.',
  robots: { index: false }
}

export default function NotFound() {
  return (
    <DocumentPage title="Page not found">
      <p>This address does not match a page here. The files in your workspace are not affected.</p>
      <p>
        <Link href="/">Open the workspace</Link>
      </p>
    </DocumentPage>
  )
}
