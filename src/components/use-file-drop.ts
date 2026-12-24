import { useEffect, useEffectEvent, useState } from 'react'

function hasFiles(transfer: DataTransfer | null): transfer is DataTransfer {
  return transfer?.types.includes('Files') ?? false
}

/** Accepts files dropped anywhere on the page, so a near miss does not open the file in place of the app. */
export default function useFileDrop(enabled: boolean, onDrop: (transfer: DataTransfer) => void) {
  const [dragging, setDragging] = useState(false)
  const accept = useEffectEvent((transfer: DataTransfer) => {
    if (enabled) onDrop(transfer)
  })
  const isEnabled = useEffectEvent(() => enabled)

  useEffect(() => {
    let timer = 0

    // Browsers repeat this event while files are over the page. When it stops, the files left or the
    // drag was cancelled, which no single event reports in every browser.
    function dragOver(event: DragEvent) {
      if (!hasFiles(event.dataTransfer)) return
      event.preventDefault()
      event.dataTransfer.dropEffect = isEnabled() ? 'copy' : 'none'
      setDragging(isEnabled())
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setDragging(false), 500)
    }

    function drop(event: DragEvent) {
      if (!hasFiles(event.dataTransfer)) return
      event.preventDefault()
      window.clearTimeout(timer)
      setDragging(false)
      accept(event.dataTransfer)
    }

    window.addEventListener('dragover', dragOver)
    window.addEventListener('drop', drop)

    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('dragover', dragOver)
      window.removeEventListener('drop', drop)
    }
  }, [])

  return dragging
}
