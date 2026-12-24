import Link from 'next/link'

export default function ArchiveNotice() {
  return (
    <aside className="archive-notice" aria-label="Project archive">
      <div className="shell archive-notice-inner">
        <p>
          Archived 2024 technical test<span className="notice-detail">. The demo still works.</span>
        </p>
        <Link href="/about/">About this project</Link>
      </div>
    </aside>
  )
}
