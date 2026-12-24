import { JsonLd } from '@santi020k/og/react'

import DocumentPage from '../../components/document-page'
import { privacy, site } from '../../site'

export const metadata = site.next(privacy)

export default function Privacy() {
  return (
    <>
      <JsonLd page={privacy} site={site.options} />
      <DocumentPage title="Privacy">
        <p>
          File Manager keeps your imported files, file names, and folder structure in browser storage on this device.
          The app does not send file contents to a server, and it has no accounts, analytics, or cookies.
        </p>
        <h2>Who can see your files</h2>
        <p>
          Your workspace belongs to this browser profile and site address. Anyone who uses the same browser profile can
          open it.
        </p>
        <h2>How files are removed</h2>
        <p>
          Moving a file to Trash keeps the file in browser storage so you can restore it. Permanently deleting it
          removes it from the workspace.
        </p>
        <p>
          Clearing site data removes the whole workspace. A browser can also clear it when the device runs low on space,
          and Safari can clear it when you have not visited for a while. Download a copy of any file you want to keep.
        </p>
      </DocumentPage>
    </>
  )
}
