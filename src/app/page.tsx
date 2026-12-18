import { JsonLd } from '@santi020k/og/react'

import FileManager from '../components/file-manager'
import { home, site } from '../site'

export const metadata = site.next(home)

export default function Home() {
  return (
    <>
      <JsonLd page={home} site={site.options} />
      <FileManager />
    </>
  )
}
