import Image from 'next/image'
import Link from 'next/link'

export default function Masthead() {
  return (
    <header className="masthead">
      <div className="shell masthead-inner">
        <Link href="/" className="brand" aria-label="File Manager home">
          <Image src="/assets/logos/document-stack.svg" alt="" width={36} height={36} priority />
          <span>File Manager</span>
        </Link>
      </div>
    </header>
  )
}
