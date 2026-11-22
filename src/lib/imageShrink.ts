/**
 * src/lib/imageShrink.ts  (v0.11.137 — IMG-1)
 *
 * Shrinks an image in the browser before it is uploaded, so a 2–5 MB phone
 * photo becomes ~100–300 KB. Supabase's 1 GB of file storage is the site's
 * first capacity wall (deferred-work, SC), and smaller images also load faster.
 *
 * The operator asked about SVG (2026-11-22). SVG doesn't suit photos, so this
 * re-encodes as a raster format. Which one depends on where the image ends up:
 *   - song cover / avatar → JPEG. The link-preview images (`opengraph-image`,
 *     Satori + resvg) draw these, and resvg can't draw WebP — a WebP cover
 *     came out as a black square there (checked with next/og). JPEG has no
 *     transparency, so transparent pixels get the site's dark background.
 *   - profile banner → WebP (smaller; never drawn in a link preview).
 *
 * Never makes things worse: GIF (animation), SVG, HEIC (the browser can't
 * decode it), an unsupported encoder, any error, or a result that isn't
 * smaller → the original file, exactly as before IMG-1.
 */

export type ImagePurpose = 'songCover' | 'avatar' | 'banner'

export interface ShrinkTarget {
  /** Longest side, in pixels. */
  maxSide: number
  type: 'image/jpeg' | 'image/webp'
  quality: number
}

export const SHRINK_TARGETS: Record<ImagePurpose, ShrinkTarget> = {
  songCover: { maxSide: 1200, type: 'image/jpeg', quality: 0.85 },
  avatar: { maxSide: 512, type: 'image/jpeg', quality: 0.85 },
  banner: { maxSide: 1600, type: 'image/webp', quality: 0.82 },
}

/** Background behind transparent pixels in JPEG — the site's deep matte black. */
export const JPEG_BACKGROUND = '#06060A'

/** Formats re-encoded. GIF / SVG / HEIC and anything else stay as they are. */
const SHRINKABLE = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/bmp', 'image/avif'])

export function canShrink(type: string): boolean {
  return SHRINKABLE.has(type.toLowerCase())
}

/** The size to draw at: the longest side capped at `maxSide`, never enlarged. */
export function fitWithin(width: number, height: number, maxSide: number): { width: number; height: number } {
  if (!(width > 0) || !(height > 0)) return { width: 0, height: 0 }
  const scale = Math.min(1, maxSide / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/** `photo.HEIC.png` → `photo.HEIC.jpg`; a name without an extension gets one. */
export function renameForType(name: string, type: ShrinkTarget['type']): string {
  const ext = type === 'image/webp' ? 'webp' : 'jpg'
  const dot = name.lastIndexOf('.')
  const base = dot > 0 ? name.slice(0, dot) : name || 'image'
  return `${base}.${ext}`
}

/** What the browser part needs — injectable so the logic is testable. */
export interface ShrinkDeps {
  decode(file: File): Promise<{ width: number; height: number; source: CanvasImageSource; close?: () => void }>
  encode(
    source: CanvasImageSource,
    size: { width: number; height: number },
    target: ShrinkTarget,
  ): Promise<Blob | null>
}

export async function shrinkImage(file: File, purpose: ImagePurpose, deps: ShrinkDeps = browserDeps): Promise<File> {
  const target = SHRINK_TARGETS[purpose]
  if (!canShrink(file.type)) return file
  try {
    const img = await deps.decode(file)
    try {
      const size = fitWithin(img.width, img.height, target.maxSide)
      if (!size.width) return file
      const blob = await deps.encode(img.source, size, target)
      // An encoder that doesn't know the type falls back to PNG — keep the original then.
      if (!blob || blob.type !== target.type || blob.size >= file.size) return file
      return new File([blob], renameForType(file.name, target.type), { type: target.type, lastModified: Date.now() })
    } finally {
      img.close?.()
    }
  } catch {
    return file
  }
}

const browserDeps: ShrinkDeps = {
  async decode(file) {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    return { width: bitmap.width, height: bitmap.height, source: bitmap, close: () => bitmap.close() }
  },
  async encode(source, size, target) {
    const canvas = document.createElement('canvas')
    canvas.width = size.width
    canvas.height = size.height
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    if (target.type === 'image/jpeg') {
      ctx.fillStyle = JPEG_BACKGROUND
      ctx.fillRect(0, 0, size.width, size.height)
    }
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(source, 0, 0, size.width, size.height)
    return new Promise((resolve) => canvas.toBlob(resolve, target.type, target.quality))
  },
}
