import { coverDataUri } from '@/lib/covers'
import { cn } from '@/lib/utils'

/**
 * src/c/ui/SongCover.tsx  (v0.11.132)
 *
 * The generated cover of a song that has no uploaded image: colour family
 * from the genre, style and details from the song id (src/lib/covers).
 * Callers keep their own `cover_url ? <img …> : <SongCover …>` branch —
 * an uploaded cover always wins.
 *
 * Decorative (the title is always written next to it), so `alt=""` and
 * hidden from screen readers. No hooks: usable from server components
 * (song page hero, profile) and client components (song card) alike —
 * the generator is pure and memoised, so server and browser render the
 * same `src` and hydration agrees.
 *
 * The <img> fills whatever box `className` gives it; `object-cover` crops
 * the square cover to the box (the wide song card shows its middle band).
 */

interface SongCoverProps {
  songId: string
  genre?: string | null
  /** v0.11.133 (CV-2) — the owner's choice (m031); null / 0 = automatic. */
  style?: string | null
  variant?: number | null
  className?: string
  /** Above-the-fold use (song page hero): load right away. */
  eager?: boolean
}

export function SongCover({ songId, genre, style, variant, className, eager = false }: SongCoverProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={coverDataUri({ id: songId, genre, style, variant })}
      alt=""
      aria-hidden="true"
      draggable={false}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      data-song-cover=""
      className={cn('object-cover select-none', className)}
    />
  )
}
