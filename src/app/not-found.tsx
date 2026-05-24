import Link from 'next/link'
import { Music2 } from 'lucide-react'

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center text-center px-4">
      <div>
        <div className="text-6xl mb-6">🎵</div>
        <h1 className="text-4xl font-bold text-white mb-3">404</h1>
        <p className="text-white/50 mb-8">הדף שחיפשת לא נמצא</p>
        <Link href="/" className="btn-cyan">
          חזור לדף הבית
        </Link>
      </div>
    </div>
  )
}
