import type { CSSProperties } from 'react'
import { bidiTokens, isRtlScript } from '@/lib/og/text'

/**
 * Render text inside a Satori (`next/og`) image with correct
 * right-to-left handling. Satori has no bidi support, so Hebrew
 * rendered as plain text comes out mirrored — see `bidiTokens()` in
 * `./text.ts`. This component splits the text into visual-order word
 * tokens and lays them out in a wrapping flex row (reversed for RTL).
 *
 * `style` is applied to the wrapper; pass font size, colour etc. as
 * usual. Direction is detected from the text unless `rtl` is given.
 */
export function BidiText({
  text,
  style,
  rtl,
}: {
  text: string
  style?: CSSProperties
  rtl?: boolean
}) {
  const isRtl = rtl ?? isRtlScript(text)
  const fontSize = typeof style?.fontSize === 'number' ? style.fontSize : 32
  return (
    <div
      style={{
        ...style,
        display: 'flex',
        flexDirection: isRtl ? 'row-reverse' : 'row',
        flexWrap: 'wrap',
        justifyContent: 'flex-start',
        columnGap: Math.round(fontSize * 0.26),
      }}
    >
      {bidiTokens(text, isRtl).map((token, i) => (
        <span key={i}>{token}</span>
      ))}
    </div>
  )
}
