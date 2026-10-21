'use client'

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

/**
 * src/c/sng/page/SongTabs.tsx  (v0.11.92 — song page redesign)
 *
 * Tabs under the player ("C" in the design canvas): lyrics, production
 * checklist, community suggestions. The panels are rendered by the
 * server page and handed in as nodes; every panel stays mounted and the
 * inactive ones are `hidden`, so lyrics remain in the HTML for search
 * engines and client panels (checklist, suggestions) keep their state.
 *
 * Keyboard: the WAI-ARIA tabs pattern — arrows move between tabs
 * (reading direction aware), Home / End jump to the ends.
 * With a single tab the strip is skipped and the panel shows alone.
 * The panels (lyrics, checklist, suggestions) bring their own card, so
 * the strip is a row of pills above them, not another frame.
 */

export interface SongTab {
  id: string
  label: string
  content: ReactNode
}

export function SongTabs({ tabs, ariaLabel, initialTab = null }: { tabs: SongTab[]; ariaLabel: string; initialTab?: string | null }) {
  // v0.11.120 — `?tab=<id>` (e.g. a link to the saved agreement) opens that tab.
  const [active, setActive] = useState(tabs.find((x) => x.id === initialTab)?.id ?? tabs[0]?.id ?? '')
  const baseId = useId()
  const buttonsRef = useRef<(HTMLButtonElement | null)[]>([])

  if (tabs.length === 0) return null
  if (tabs.length === 1) return <div>{tabs[0].content}</div>

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const index = tabs.findIndex((tab) => tab.id === active)
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl'
    let next = index
    if (e.key === 'ArrowLeft') next = rtl ? index + 1 : index - 1
    else if (e.key === 'ArrowRight') next = rtl ? index - 1 : index + 1
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = tabs.length - 1
    else return
    e.preventDefault()
    next = (next + tabs.length) % tabs.length
    setActive(tabs[next].id)
    buttonsRef.current[next]?.focus()
  }

  return (
    <div className="space-y-3">
      <div
        role="tablist"
        aria-label={ariaLabel}
        onKeyDown={onKeyDown}
        className="flex flex-wrap gap-1 p-1 rounded-2xl bg-white/[0.05] w-fit max-w-full"
      >
        {tabs.map((tab, i) => {
          const selected = tab.id === active
          return (
            <button
              key={tab.id}
              ref={(el) => { buttonsRef.current[i] = el }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(tab.id)}
              className={`min-h-[40px] px-4 rounded-xl text-sm transition-colors ${
                selected ? 'bg-cyan-400/15 text-white font-semibold' : 'text-white/65 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          )
        })}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`${baseId}-panel-${tab.id}`}
          aria-labelledby={`${baseId}-tab-${tab.id}`}
          hidden={tab.id !== active}
        >
          {tab.content}
        </div>
      ))}
    </div>
  )
}
