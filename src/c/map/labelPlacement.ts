/**
 * src/c/map/labelPlacement.ts  (v0.11.129 — M-1)
 *
 * Names on the map without overlaps (operator, 2026-11-02: _"כולם, בלי
 * חפיפות"_). Greedy: candidates come in priority order (cities, then local
 * councils, regional councils, settlements; bigger first); each takes its
 * box if it is inside the view and doesn't touch a box already taken (or an
 * obstacle — the map's own city names). As the map zooms in, more fit,
 * until every name shows. Pure — screen coordinates in, chosen labels out.
 */
export interface LabelCandidate {
  key: string
  text: string
  /** Screen position of the label's centre (px). */
  x: number
  y: number
  /** Font size (px). */
  size: number
}

export interface Box {
  x1: number
  y1: number
  x2: number
  y2: number
}

/** A label's box: width from the text (a little generous), centred on the point. */
export function labelBox(c: Pick<LabelCandidate, 'text' | 'x' | 'y' | 'size'>, pad = 2): Box {
  const w = Math.ceil([...c.text].length * c.size * 0.6) + 6
  const h = c.size + 4
  return { x1: c.x - w / 2 - pad, y1: c.y - h / 2 - pad, x2: c.x + w / 2 + pad, y2: c.y + h / 2 + pad }
}

const overlaps = (a: Box, b: Box) => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2

export function placeLabels(candidates: LabelCandidate[], obstacles: Box[], view: { w: number; h: number }): LabelCandidate[] {
  const taken: Box[] = [...obstacles]
  const placed: LabelCandidate[] = []
  for (const c of candidates) {
    const box = labelBox(c)
    if (box.x1 < 0 || box.y1 < 0 || box.x2 > view.w || box.y2 > view.h) continue
    if (taken.some((t) => overlaps(t, box))) continue
    taken.push(box)
    placed.push(c)
  }
  return placed
}

/** Names compared loosely (spaces, dashes, quotes don't count): "תל אביב - יפו" = "תל אביב–יפו". */
export function sameName(a: string, b: string): boolean {
  const n = (s: string) => s.replace(/[\s\-–—'"׳״]/g, '').toLowerCase()
  return n(a) === n(b)
}
