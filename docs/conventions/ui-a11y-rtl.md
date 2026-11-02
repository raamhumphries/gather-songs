# UI, RTL, and Accessibility Conventions

> Conventions #10 and #13 govern the visible + accessible surface — logical-property RTL, WCAG 2.2 AA baseline. Read before touching layout, focus behaviour, keyboard handling, or copy for screen readers.

> _Extracted from `.ai-context.md` during v0.11.82 docs reorg. Numbers preserved from the original for stable cross-references._

---


## 10. RTL/LTR — prefer logical properties over physical (v0.11.57)

The project ships in both Hebrew (RTL) and English (LTR). The body
direction comes from `<html dir={dir}>` set by the server layout against
the active locale cookie. **Hardcoding `direction: rtl` anywhere is a
regression** — it overrides the document attribute and silently breaks
the English UI without breaking a build.

For new code:

```tsx
// ✅ DO — logical Tailwind utilities (resolve correctly in both directions)
className="absolute top-3 start-3"           // top-leading corner
className="ps-10 pe-4 text-start"            // padding-inline-start, padding-inline-end
className="border-e border-white/5"          // border-inline-end
className="ms-2 me-1"                        // margin-inline-start, margin-inline-end

// ❌ DON'T — physical utilities lock the layout to one direction
className="absolute top-3 right-3"
className="pr-10 pl-4 text-right"
className="border-l border-white/5"
className="mr-2 ml-1"
```

For inline styles (where Tailwind doesn't reach):

```tsx
// ✅ DO
style={{ insetInlineStart: '12px' }}         // = right in RTL, left in LTR
style={{ insetInlineEnd: '12px' }}           // = left in RTL, right in LTR

// ❌ DON'T
style={{ right: '12px' }}
style={{ left: '12px' }}
```

**Direction-aware arrow icons** — use `<DirectionalIcon intent="…" />`
from `src/c/ui/DirectionalIcon.tsx` instead of hardcoded
`<ArrowLeft />` / `<ArrowRight />` / `<ChevronLeft />` etc. Six intents
available: `forward` / `back` / `chevron-forward` / `chevron-back` /
`message-incoming` / `message-outgoing`. The component reads `dir`
from `useTranslation()` and picks the correct Lucide icon.

**Exceptions** (physical positioning is correct, not a bug):

1. **Inputs forced LTR** (email, password, URL, phone fields):
   wrap the surrounding `<div className="relative">` in `dir="ltr"`
   so logical properties on children resolve to the input's actual
   leading edge (left) regardless of page direction. Don't apply
   `dir="ltr"` only to the `<input>` itself — the absolutely-positioned
   icon next to it would still resolve `inset-inline-start` against
   the page's direction. See AuthModal for the pattern.

2. **Map overlays that coordinate with Leaflet's hardcoded controls**:
   Leaflet's built-in `zoomControl: true` puts its zoom buttons at
   physical `top-left` in BOTH directions (Leaflet has no built-in
   RTL flip). Map overlays positioned to AVOID those zoom controls
   (e.g. `MapSearch` at `top-4 right-4`) must stay PHYSICAL — using
   logical `top-4 end-4` would put search at top-LEFT in RTL, on top
   of the zoom controls. The MapSearch outer wrapper has a long
   inline comment documenting this; respect it.

3. **Decorative symmetric pairs** (e.g. the two ambient glow blobs
   at the top of `app/page.tsx` — one at `right-1/4` and one at
   `left-1/4`). These are decorative bookends that look identical in
   either direction; flipping them with `start` / `end` would just
   swap which glow is which without any visual benefit.

4. **Numeric / monospace displays** (e.g. `ListeningMode.tsx` timer
   uses `font-mono w-10 text-right`). Numbers are read left-to-right
   universally, and `text-right` for a numeric display is a numeric
   alignment convention, not a directional choice.

5. **Toggle switch thumbs using `translate-x-*`**: Tailwind's
   `translate-x` is physical (no auto-flip in RTL). If you build a
   switch with `peer-checked:after:translate-x-5`, the thumb slide
   direction is locked to ONE language. A direction-aware switch
   needs `rtl:peer-checked:after:-translate-x-5` paired with the
   default. (UploadSongForm / EditSongForm toggles are on the
   "needs dedicated test pass" list for this reason.)

**Lang attributes for mixed-language content** — wrap English brand
names, technical strings, and other LTR fragments embedded in Hebrew
prose with `<span lang="en">…</span>` so screen readers switch voices.
Already applied to "Gather Songs" in Navbar / Footer / AuthModal, and
to the email placeholder. Apply the same to YouTube / Spotify / Suno
service names if they get a dedicated UI label in the future (the
short pill labels inside ListeningMode are borderline — current
practice is to leave them un-attributed since they're glyph-adjacent
and screen-reader-announced as "YouTube" correctly by Heebo's fallback
already).

---


## 13. Accessibility baseline (WCAG 2.2 AA) — established v0.11.52

Every new component must satisfy the following before merging. The audit
report behind this convention lives in the v0.11.51 conversation; the
patch that established the baseline is v0.11.52.

**Contrast — use design tokens, not Tailwind opacity for text.**
- Text colour comes from `var(--text-primary | --text-secondary | --text-muted)`
  or `text-white`. All three tokens are ≥8.9:1 against `--bg #06060A`.
- For Tailwind opacity utilities on text, the **floor is `/55`**. Anything
  below `text-white/50` fails AA at our background. The bulk rewrite in
  v0.11.52 caught 126 violations; new code should not reintroduce them.
- Inline `color: 'rgba(255,255,255,X)'` in `style={{}}` props — same rule,
  X ≥ 0.55. Same for inline-HTML popup strings (e.g. Leaflet popup builders
  in `CreatorMap.tsx`) — keep alphas ≥ 0.65 for body text, ≥ 0.7 for hints.

**Focus indicators — every interactive element must show one.**
- `globals.css` ships a global `:focus-visible { outline: 2px solid var(--cyan); outline-offset: 2px; }`.
- Custom button classes (`.btn-cyan / .btn-violet / .btn-ghost`) have explicit
  `:focus-visible` overrides — add the same when introducing a new variant.
- `outline-none` is allowed ONLY when paired with a custom visible focus state.
  The audit caught `write/page.tsx` doing `outline-none border-none` with no
  replacement; never repeat that.
- Slider thumbs use the arbitrary-variant pattern in `SongPlayer.tsx` (24px
  hit area, optionally smaller visual via inset shadows). Don't ship slider
  thumbs below 24px.

**Form labels — `htmlFor`/`id` pairing is mandatory.**
- Generate IDs with `useId()` once per form, build an `id` object keyed by
  field name. Pattern established in `UploadSongForm.tsx`, `EditSongForm.tsx`,
  `AuthModal.tsx`, `ProfileEditForm.tsx`, `SetLocationModal.tsx`,
  `write/page.tsx`.
- Required fields: visible asterisk for sighted users + `<span class="sr-only">(חובה)</span>`
  for SR + `required aria-required="true"` on the input.
- Error messages: `id={id.error}`, wrap in `role="alert" aria-live="assertive"`,
  and link from the offending input via `aria-invalid={!!error} aria-describedby={error ? id.error : undefined}`.
- Helper text: own id, linked via `aria-describedby`.
- File inputs: NEVER `className="hidden"` (kills Tab order). Use `className="sr-only"`
  so keyboard users can still reach the input, with the visible label/dropzone wrapping it via `htmlFor`.

**Icon-only buttons — every one needs `aria-label`.**
- `<button><Icon /></button>` is incomplete. Add `aria-label="..."` in Hebrew
  AND `aria-hidden="true"` on the inner `<Icon />` (the icon shouldn't be
  announced separately; the button name covers it).
- Toggles use `aria-pressed={state}` (mute, show-password, etc.) so SR users
  hear the current state, not just the next-action label.

**Modals — minimum semantics.**
- `role="dialog" aria-modal="true" aria-labelledby={titleId}`.
- Title element has matching `id={titleId}`.
- Backdrop has `aria-hidden="true"` and stops propagation only on the dialog
  inner box (so backdrop click closes, content click doesn't).
- Escape key handler closes the modal. Standard pattern:
  ```tsx
  useEffect(() => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, onClose])
  ```
- **Focus trap (established v0.11.53)**: wrap the dialog box in
  `<FocusTrap from 'focus-trap-react'>`. Standard options:
  ```tsx
  <FocusTrap
    focusTrapOptions={{
      escapeDeactivates: () => { onClose(); return true },
      allowOutsideClick: true, // preserves backdrop-click-to-close
      initialFocus: () => /* first input or close button */,
    }}
  >
    <div role="dialog" aria-modal="true" aria-labelledby={titleId}>...</div>
  </FocusTrap>
  ```
  `returnFocusOnDeactivate` is left at default (true) — focus returns to
  the element that opened the dialog when it closes. KEEP the explicit
  Escape `useEffect` listener as belt-and-braces (focus-trap-react's own
  Escape handling only fires while the trap is active).
- **Menus are NOT modals** — see the next section.

**Menus & contextual dropdowns — `role="menu"`, NOT `role="dialog"`.**
- `role="menu"` with `aria-labelledby={titleId}` pointing at a short
  header element.
- Each binary-toggle item is `role="menuitemcheckbox"` with `aria-checked`.
  Plain action items are `role="menuitem"`.
- Arrow-key navigation is mandatory (WAI-ARIA Authoring Practices):
  Arrow Up/Down cycles, Home/End jumps to bounds, Enter/Space invokes
  (handled by native `<button>`). Pattern in `AddToTeamMenu.tsx`:
  ```tsx
  const itemRefs = useRef<Array<HTMLElement | null>>([])
  const [focusedIndex, setFocusedIndex] = useState(0)
  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    // ArrowDown / ArrowUp / Home / End → update focusedIndex,
    // then itemRefs.current[nextIndex]?.focus()
  }
  ```
  Each item has `tabIndex={focusedIndex === idx ? 0 : -1}` (roving
  tabindex) so the menu has exactly ONE Tab stop and arrows handle
  internal navigation.
- Auto-focus the first item on mount.
- Menus close on Escape and outside click — do NOT trap focus.
  `focus-trap-react` is for modals only.
- If the menu contains an inline form (like AddToTeamMenu's "new team"
  expansion), bail out of arrow-key handling while the form is open
  (`if (showInlineForm) return`) so the input's own arrow behaviour
  takes over.

**Disclosure menus — `aria-expanded` + `aria-controls` mandatory.**
- Pattern in `Navbar.tsx`: button has `aria-haspopup="menu"`,
  `aria-expanded={isOpen}`, `aria-controls="menu-id"`. The menu container
  has matching `id="menu-id"` and `role="menu"` with `aria-label="..."`.
- Escape key closes; established via the same `useEffect` pattern as modals.

**Target size — 24×24 minimum (WCAG 2.5.8).**
- `StarRating.tsx` uses padding to widen the hit area without inflating the
  glyph (`HIT_AREA` map keyed by size variant). Same trick works for any
  icon button: `<button class="p-2"><Icon class="w-3 h-3" /></button>` gives
  a 28px hit area around a 12px icon.
- Range slider thumbs: 24×24 (see `SongPlayer.tsx` arbitrary-variants).

**Multimedia & range inputs — `aria-label` + `aria-valuetext`.**
- Sliders need a Hebrew `aria-label` AND an `aria-valuetext` so SR users
  hear a human value: `aria-valuetext="0:23 מתוך 3:45"` for time, not raw seconds.
- `<audio>` / `<iframe>` regions wrap in `role="region" aria-label="..."`.

**Foreign language inline — `<span lang="en">`.**
- Brand names (YouTube, Spotify, Suno, etc.) inside Hebrew text should be
  wrapped so screen readers switch pronunciation (WCAG 3.1.2).

**Image alt text — empty for decorative, descriptive otherwise.**
- Avatars next to a visible username: `alt=""` (decorative — the name
  carries the meaning).
- Song cover images: `alt={song.title}`.
- Upload preview thumbnails (where the source filename is shown nearby):
  `alt=""`.
- NEVER `alt="avatar"` / `alt="preview"` (English placeholders).

**Reduced motion — `prefers-reduced-motion: reduce` is honoured globally.**
- The `@media (prefers-reduced-motion: reduce)` block in `globals.css`
  collapses animations across the board. New `@keyframes` automatically
  respect it — you don't need to wrap each one. If you need an animation
  that survives reduced-motion (e.g. a critical loading indicator), apply
  it via inline `style` so the global rule doesn't reach it, and document why.

**Skip-to-content link — already global.**
- The `<a href="#main-content" class="sr-only focus:not-sr-only">` lives in
  `layout.tsx`. `<main id="main-content" tabIndex={-1}>` is the jump target.
  Don't change the id without updating both.

**Grep-based pre-commit checks for this baseline:**
```bash
# Any text-white opacity below 50 is a contrast regression
grep -rn "text-white/\(1[0-9]\|2[0-9]\|3[0-9]\|4[0-9]\)\b" src/ --include="*.tsx"

# Any range slider thumb below 24px
grep -rn "slider-thumb\]:w-[123]\b\|slider-thumb\]:h-[123]\b" src/ --include="*.tsx"

# Any unnamed icon button — heuristic: a button containing only a lucide
# component, with no aria-label or visible text child. Hand-check the hits.
grep -rn 'button[^>]*onClick' src/ --include="*.tsx" | grep -v "aria-label"
```
Run all three; results should be empty (or hand-justifiable) before shipping.


---

## Fixed overlays are portals (v0.11.125 — §0.11.125-A)

A dialog or sheet with `position: fixed` that can render inside a card goes
through `createPortal(…, document.body)`. `.glass` has a real
`backdrop-filter`, and that makes the card the containing block of every
`fixed` descendant: the overlay is sized and placed on the card, not the
window. Existing portals: the map's phone filter sheet, `MiniPlayerDock`,
`ContractTypesHelp`.

## Hebrew copy (v0.11.94 — §0.11.94-A)

- **Write Hebrew natively**, not as a translation of the English string.
  Known traps: "drop a pin" → **לסמן** (not לדקור); "muted" → **מושתק**;
  "made with love" → **באהבה**; "your feedback matters" → **חשוב לנו**;
  "collaboration" → **שיתוף פעולה** (שיתוף alone = sharing).
- **Slash-imperatives** = masculine imperative + "/י": לחץ/י, כתוב/י, סמן/י,
  נסה/י. Never past-tense stem + "/י" (לחצ/י ✗, כתב/י ✗).
- **Progress labels are the system acting** — no slash form: "מסיר מהמפה…",
  "מאתר מיקום…".
- **Agreement**: Israeli songs = שירים **ישראליים**; Israeli people = **ישראלים**.
- **Role names are data** (profile tags, checklist / credit roles). Renaming one
  = add the old spelling to `LEGACY_TAG_ALIASES` (src/lib/constants.ts) + a
  data migration — never a plain replace.
- `src/test/hebrew-copy.test.ts` lists forms that must not come back; add to it
  when the operator reports a new one.
