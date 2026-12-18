import { ArrowUpRight } from 'lucide-react'

export default function ArchiveNotice() {
  return (
    <aside className="archive-notice" aria-label="Project archive">
      <div className="shell archive-notice-inner">
        <p>File Manager is an archived project by Santiago Molina.</p>
        <a href="https://santi020k.com/">
          Visit santi020k.com <ArrowUpRight size={14} aria-hidden />
        </a>
      </div>
    </aside>
  )
}
