/**
 * src/test/image-shrink.test.ts  (v0.11.137 — IMG-1)
 *
 * Images are shrunk in the browser before upload. Rules pinned here:
 * the right size / format per purpose (JPEG where link previews draw the
 * image — resvg can't draw WebP), never enlarged, never worse than the
 * original, and any failure → the original file untouched.
 * (The real canvas path was checked in Chromium — see the changelog.)
 */
import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import {
  SHRINK_TARGETS,
  canShrink,
  fitWithin,
  renameForType,
  shrinkImage,
  type ShrinkDeps,
} from '@/lib/imageShrink'

function fileOf(name: string, type: string, size: number): File {
  const f = new File(['x'], name, { type })
  Object.defineProperty(f, 'size', { value: size })
  return f
}

function deps(width: number, height: number, out: { type: string; size: number } | null | 'throw'): ShrinkDeps & { encode: ReturnType<typeof vi.fn> } {
  const close = vi.fn()
  return {
    decode: vi.fn(async () => ({ width, height, source: {} as CanvasImageSource, close })),
    encode: vi.fn(async () => {
      if (out === 'throw') throw new Error('canvas')
      if (!out) return null
      const b = new Blob(['y'], { type: out.type })
      Object.defineProperty(b, 'size', { value: out.size })
      return b
    }),
  }
}

describe('targets', () => {
  it('JPEG where link previews draw the image, WebP for the banner', () => {
    expect(SHRINK_TARGETS.songCover).toMatchObject({ maxSide: 1200, type: 'image/jpeg' })
    expect(SHRINK_TARGETS.avatar).toMatchObject({ maxSide: 512, type: 'image/jpeg' })
    expect(SHRINK_TARGETS.banner).toMatchObject({ maxSide: 1600, type: 'image/webp' })
  })
})

describe('helpers', () => {
  it('fitWithin caps the longest side and never enlarges', () => {
    expect(fitWithin(4000, 3000, 1200)).toEqual({ width: 1200, height: 900 })
    expect(fitWithin(3000, 4000, 512)).toEqual({ width: 384, height: 512 })
    expect(fitWithin(800, 600, 1200)).toEqual({ width: 800, height: 600 })
    expect(fitWithin(10000, 3, 1600)).toEqual({ width: 1600, height: 1 })
    expect(fitWithin(0, 100, 512)).toEqual({ width: 0, height: 0 })
  })
  it('canShrink: raster formats yes; GIF, SVG, HEIC no', () => {
    for (const t of ['image/jpeg', 'image/png', 'image/webp', 'IMAGE/PNG']) expect(canShrink(t)).toBe(true)
    for (const t of ['image/gif', 'image/svg+xml', 'image/heic', '', 'audio/mpeg']) expect(canShrink(t)).toBe(false)
  })
  it('renameForType', () => {
    expect(renameForType('my photo.PNG', 'image/jpeg')).toBe('my photo.jpg')
    expect(renameForType('a.b.png', 'image/webp')).toBe('a.b.webp')
    expect(renameForType('noext', 'image/jpeg')).toBe('noext.jpg')
    expect(renameForType('.hidden', 'image/jpeg')).toBe('.hidden.jpg')
  })
})

describe('shrinkImage', () => {
  it('a big phone photo becomes a smaller JPEG cover at 1200 px', async () => {
    const d = deps(4032, 3024, { type: 'image/jpeg', size: 180_000 })
    const out = await shrinkImage(fileOf('IMG_1.png', 'image/png', 4_500_000), 'songCover', d)
    expect(out.type).toBe('image/jpeg')
    expect(out.name).toBe('IMG_1.jpg')
    // (the fake blob's real byte length is 1 — the real size check ran in Chromium)
    expect(d.encode).toHaveBeenCalledWith(expect.anything(), { width: 1200, height: 900 }, SHRINK_TARGETS.songCover)
  })

  it('banner → WebP; avatar → 512 px', async () => {
    const b = await shrinkImage(fileOf('b.jpg', 'image/jpeg', 3_000_000), 'banner', deps(3000, 1000, { type: 'image/webp', size: 90_000 }))
    expect([b.type, b.name]).toEqual(['image/webp', 'b.webp'])
    const d = deps(2000, 2000, { type: 'image/jpeg', size: 40_000 })
    await shrinkImage(fileOf('a.jpg', 'image/jpeg', 900_000), 'avatar', d)
    expect(d.encode.mock.calls[0][1]).toEqual({ width: 512, height: 512 })
  })

  it('keeps the original when the result is not smaller', async () => {
    const f = fileOf('small.jpg', 'image/jpeg', 30_000)
    expect(await shrinkImage(f, 'songCover', deps(400, 400, { type: 'image/jpeg', size: 31_000 }))).toBe(f)
  })

  it('keeps the original when the browser cannot encode the type (falls back to PNG)', async () => {
    const f = fileOf('b.jpg', 'image/jpeg', 3_000_000)
    expect(await shrinkImage(f, 'banner', deps(3000, 1000, { type: 'image/png', size: 100 }))).toBe(f)
    expect(await shrinkImage(f, 'banner', deps(3000, 1000, null))).toBe(f)
  })

  it('keeps the original on any failure, and for GIF / SVG / HEIC', async () => {
    const f = fileOf('p.png', 'image/png', 3_000_000)
    expect(await shrinkImage(f, 'songCover', deps(3000, 1000, 'throw'))).toBe(f)
    const broken: ShrinkDeps = { decode: async () => { throw new Error('HEIC') }, encode: async () => null }
    expect(await shrinkImage(f, 'songCover', broken)).toBe(f)
    expect(await shrinkImage(f, 'songCover', deps(0, 0, { type: 'image/jpeg', size: 1 }))).toBe(f)
    for (const t of ['image/gif', 'image/svg+xml', 'image/heic']) {
      const g = fileOf('x', t, 3_000_000)
      const d = deps(100, 100, { type: 'image/jpeg', size: 1 })
      expect(await shrinkImage(g, 'songCover', d)).toBe(g)
      expect(d.decode).not.toHaveBeenCalled()
    }
  })

  it('without a browser canvas (tests, old browsers) the original goes through', async () => {
    const f = fileOf('p.png', 'image/png', 3_000_000)
    expect(await shrinkImage(f, 'avatar')).toBe(f)
  })
})

describe('wiring', () => {
  const src = (p: string) => readFileSync(path.resolve(__dirname, '..', p), 'utf8')
  it('the song upload shrinks the cover before the storage check and the upload', () => {
    const s = src('c/sng/upload/useUploadSong.ts')
    expect(s).toContain("await shrinkImage(coverFile, 'songCover')")
    expect(s.indexOf("shrinkImage(coverFile, 'songCover')")).toBeLessThan(s.indexOf('checkStorageRoom(supabase, bytes)'))
    expect(s).toContain(".upload(path, cover, { upsert: true })")
  })
  it('the profile editor shrinks the avatar and the banner', () => {
    const s = src('c/pro/ProfileEditForm.tsx')
    expect(s).toContain("shrinkImage(avatarFile, 'avatar')")
    expect(s).toContain("shrinkImage(coverFile, 'banner')")
    expect(s).toContain('uploadBytes(avatar, banner)')
  })
})
