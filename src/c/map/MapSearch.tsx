'use client'

import { Search, MapPin, Loader2 } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { ResultsAnnouncer } from '@/c/ui/ResultsAnnouncer'
import { useTranslation } from '@/i18n/I18nProvider'

interface SearchResult {
  display_name: string
  lat: string
  lon: string
  boundingbox?: [string, string, string, string] // [south, north, west, east]
}

interface MapSearchProps {
  onLocationSelect: (lat: number, lng: number, bounds?: [number, number, number, number]) => void
}

/**
 * MapSearch — Israel-focused Nominatim address autocomplete.
 *
 * v0.11.61: full ARIA 1.2 "Combobox with List Autocomplete" pattern
 * (https://www.w3.org/WAI/ARIA/apg/patterns/combobox/). Previously the
 * dropdown was rendered as a stack of `<button>` elements with no
 * keyboard navigation between them — keyboard users had to Tab through
 * every suggestion, which is wrong for a single-stop autocomplete. The
 * conversion adopts the virtual-focus model:
 *
 *   - The text input carries the combobox role + `aria-expanded` +
 *     `aria-controls` + `aria-activedescendant` + `aria-autocomplete="list"`.
 *   - The listbox is a real `<ul role="listbox">`, always present in
 *     the DOM (so `aria-controls` always points at something real),
 *     hidden via the `hidden` HTML attribute when collapsed.
 *   - Each option is `<li role="option">` with a stable `id` and
 *     `aria-selected={isActive}`.
 *   - Arrow Down/Up/Home/End move a virtual selection (`activeIndex`)
 *     between options WITHOUT moving DOM focus — focus stays on the
 *     input throughout, so the user can keep typing without re-Tabbing.
 *   - Enter activates the virtually-focused option.
 *   - Escape closes the listbox first; a second Escape clears the
 *     query field (WAI-ARIA APG two-step escape convention).
 *   - Mouse hover updates `activeIndex` so the visual highlight tracks
 *     the mouse, and clicking still works exactly as before.
 *
 * The `ResultsAnnouncer` live-region added in v0.11.60 is kept and
 * complements the combobox semantics: SRs hear the result-count
 * change AND then can arrow-key through individual options with
 * `aria-activedescendant`-driven per-option announcements.
 */
export function MapSearch({ onLocationSelect }: MapSearchProps) {
  // v0.11.58 — placeholder routed through the dictionary, and the
  // `Accept-Language` header on the Nominatim request now flips with the
  // active locale so the autocomplete returns Hebrew names ("תל אביב")
  // for Hebrew users and English transliterations ("Tel Aviv") for
  // English users. The dataset is the same; only the labels swap.
  const { t, locale } = useTranslation()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  // -1 means "no virtual focus" — the listbox is open but no option
  // is yet highlighted. The first Arrow Down press promotes -1 → 0.
  const [activeIndex, setActiveIndex] = useState<number>(-1)

  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const wrapperRef = useRef<HTMLDivElement | null>(null)
  const optionRefs = useRef<Array<HTMLLIElement | null>>([])

  // Stable IDs for the combobox/listbox relationship. `useId()`
  // guarantees uniqueness across multiple MapSearch instances on
  // the same page (none today, but defensive — the cost is zero).
  const baseId = useId()
  const listboxId = `${baseId}-listbox`
  const optionId = (i: number) => `${baseId}-opt-${i}`

  // Close dropdown when clicking outside the wrapper. Listens on
  // `mousedown` (not `click`) so the close fires BEFORE any click
  // handlers inside other UI run — that ordering is what makes the
  // pattern feel responsive.
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false)
        setActiveIndex(-1)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Reset virtual focus whenever the results set changes. A new
  // search round produces a different list, so the previous
  // `activeIndex` either points at a different address or is out
  // of range entirely. Also trim the ref array to the new length
  // so stale element refs don't linger.
  useEffect(() => {
    setActiveIndex(-1)
    optionRefs.current = optionRefs.current.slice(0, results.length)
  }, [results])

  // Scroll the active option into view when the user arrow-keys
  // past the visible edge of the dropdown. `block: 'nearest'` is
  // the gentlest scroll behaviour — it only moves the viewport if
  // the option is currently off-screen, no jarring re-centering on
  // every Arrow press.
  useEffect(() => {
    if (activeIndex < 0) return
    optionRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex])

  const searchLocation = async (searchQuery: string) => {
    if (!searchQuery || searchQuery.length < 2) {
      setResults([])
      return
    }

    setIsSearching(true)
    try {
      // Nominatim API with Israeli focus
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?` +
          new URLSearchParams({
            q: searchQuery,
            format: 'json',
            countrycodes: 'il', // Israel only
            limit: '5',
            addressdetails: '1',
          }),
        {
          headers: {
            // Nominatim honors `Accept-Language` for the labels it
            // returns. Hebrew users get "תל אביב"; English users get
            // "Tel Aviv". The underlying coordinates are identical.
            'Accept-Language': locale === 'he' ? 'he' : 'en',
          },
        }
      )

      if (response.ok) {
        const data = (await response.json()) as SearchResult[]
        setResults(data)
        setIsOpen(true)
      }
    } catch (error) {
      console.error('Search error:', error)
    } finally {
      setIsSearching(false)
    }
  }

  const handleInputChange = (value: string) => {
    setQuery(value)

    // Debounce search
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current)
    }

    searchTimeoutRef.current = setTimeout(() => {
      searchLocation(value)
    }, 300)
  }

  const activateResult = (result: SearchResult) => {
    const lat = parseFloat(result.lat)
    const lng = parseFloat(result.lon)

    // Convert boundingbox to [south, north, west, east] format
    let bounds: [number, number, number, number] | undefined
    if (result.boundingbox) {
      bounds = [
        parseFloat(result.boundingbox[0]), // south
        parseFloat(result.boundingbox[1]), // north
        parseFloat(result.boundingbox[2]), // west
        parseFloat(result.boundingbox[3]), // east
      ]
    }

    onLocationSelect(lat, lng, bounds)
    setQuery(result.display_name)
    setIsOpen(false)
    setActiveIndex(-1)
  }

  /**
   * Keyboard combobox navigation. Implements the WAI-ARIA APG
   * "Combobox with List Autocomplete" virtual-focus model: DOM focus
   * stays on the input throughout; `aria-activedescendant` on the
   * input points at the currently virtually-focused option's `id`.
   * This means keyboard users navigate the list WITHOUT losing the
   * ability to keep typing — there's no Tab dance between input and
   * options.
   */
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const len = results.length

    // Special case — ArrowDown on a CLOSED dropdown with buffered
    // results should re-open it. Lets the user dismiss with Escape
    // and bring the list back without retyping.
    if (e.key === 'ArrowDown' && !isOpen && len > 0) {
      e.preventDefault()
      setIsOpen(true)
      setActiveIndex(0)
      return
    }

    // For any other key when the listbox is closed/empty, do nothing —
    // let the input handle its native keystrokes (typing, Home/End for
    // the text cursor, etc.).
    if (!isOpen || len === 0) return

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        // Wrap to first when past the last (APG-recommended).
        setActiveIndex((i) => (i + 1 >= len ? 0 : i + 1))
        break
      case 'ArrowUp':
        e.preventDefault()
        // -1 → last; first → last (wrap).
        setActiveIndex((i) => (i <= 0 ? len - 1 : i - 1))
        break
      case 'Home':
        e.preventDefault()
        setActiveIndex(0)
        break
      case 'End':
        e.preventDefault()
        setActiveIndex(len - 1)
        break
      case 'Enter':
        // Only activate when a real option is virtually focused. With
        // activeIndex = -1, Enter is a no-op so users can hit it to
        // submit/dismiss their typed query without surprises.
        if (activeIndex >= 0 && activeIndex < len) {
          e.preventDefault()
          activateResult(results[activeIndex])
        }
        break
      case 'Escape':
        // Two-step Escape (APG): first press closes the listbox; a
        // second press (with the listbox already closed) clears the
        // typed query. The `isOpen` check at the top of the function
        // already short-circuits the second case here when the
        // listbox is closed, so we handle "first press" only.
        e.preventDefault()
        setIsOpen(false)
        setActiveIndex(-1)
        break
      case 'Tab':
        // Don't preventDefault — let focus move naturally to the next
        // tab stop. But close the dropdown so the visual state
        // matches "no longer interacting with the combobox".
        setIsOpen(false)
        setActiveIndex(-1)
        break
    }
  }

  // Tracked outside the switch so the "second Escape clears query"
  // step works: when the listbox is already closed, isOpen is false,
  // the switch never runs, and the input's native Escape would do
  // nothing — handle that here separately.
  const handleKeyDownClosedEscape = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Escape') return
    if (isOpen) return // first-press case is handled in handleKeyDown
    if (!query) return
    e.preventDefault()
    setQuery('')
    setResults([])
  }

  const isExpanded = isOpen && results.length > 0
  const activeOptionId =
    activeIndex >= 0 && activeIndex < results.length
      ? optionId(activeIndex)
      : undefined

  return (
    // v0.11.57 — outer wrapper stays at the PHYSICAL `top-4 right-4`
    // corner of the map. Leaflet's built-in zoom controls
    // (`zoomControl: true`, see CreatorMap init effect) live at
    // top-left in BOTH directions (Leaflet does not auto-flip), so
    // anchoring this search box on the opposite physical corner
    // keeps the two overlays from overlapping regardless of language.
    // Only the contents of the search box (icon position, input
    // padding, dropdown text alignment) use logical properties.
    <div ref={wrapperRef} className="absolute top-4 right-4 z-[1000] w-80">
      {/*
        Polite live-region for the address autocomplete (v0.11.60).
        The Nominatim call is already debounced 300ms upstream
        (handleInputChange), so we use a shorter announcer debounce
        (150ms) to keep the SR experience responsive — by the time
        results land they've already been quiet for ~300ms. The
        combobox semantics added in v0.11.61 mean SRs ALSO announce
        each option individually as the user arrow-keys through them
        (via aria-activedescendant); the live-region announcement is
        the "summary" the SR hears when the list first appears.
      */}
      <ResultsAnnouncer
        count={results.length}
        messageKey="a11y.results.map_search_count"
        zeroMessageKey="a11y.results.map_search_count_zero"
        debounceMs={150}
      />

      <div className="relative">
        {/* Search Input */}
        <div className="relative map-overlay rounded-xl overflow-hidden">
          {/* v0.11.57 — `right-3` → `start-3` (Tailwind logical property).
              The icon belongs at the leading edge of the input regardless
              of locale: in RTL that's the right side, in LTR the left. */}
          <div className="absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none">
            {isSearching ? (
              <Loader2 className="w-4 h-4 text-cyan animate-spin" aria-hidden="true" />
            ) : (
              <Search className="w-4 h-4 text-white/60" aria-hidden="true" />
            )}
          </div>
          <input
            type="text"
            role="combobox"
            aria-expanded={isExpanded}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={activeOptionId}
            aria-label={t('map.search_combobox_label')}
            value={query}
            onChange={(e) => handleInputChange(e.target.value)}
            onFocus={() => {
              if (results.length > 0) setIsOpen(true)
            }}
            onKeyDown={(e) => {
              handleKeyDown(e)
              handleKeyDownClosedEscape(e)
            }}
            placeholder={t('map.search_placeholder')}
            className="w-full ps-10 pe-4 py-2.5 bg-transparent border-none outline-none text-sm font-medium text-white placeholder:text-white/60"
          />
        </div>

        {/*
          Listbox — always rendered (so `aria-controls` on the input
          always points to a real element); hidden via the `hidden`
          HTML attribute when not expanded so SRs treat it as
          collapsed. Mouse hover updates `activeIndex` so the visual
          highlight tracks the cursor, matching the keyboard's virtual
          focus and giving the two input modalities a single shared
          notion of "which option is currently highlighted".

          Note: Tailwind Preflight already resets `<ul>` to
          `list-style: none; margin: 0; padding: 0;` so we don't need
          a separate `list-none` class.
        */}
        <ul
          role="listbox"
          id={listboxId}
          hidden={!isExpanded}
          aria-label={t('map.search_listbox_label')}
          className="map-overlay mt-2 rounded-xl overflow-hidden max-h-80 overflow-y-auto"
        >
          {results.map((result, index) => {
            const isActive = index === activeIndex
            return (
              <li
                key={index}
                ref={(el) => {
                  optionRefs.current[index] = el
                }}
                id={optionId(index)}
                role="option"
                aria-selected={isActive}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => activateResult(result)}
                className={`w-full px-4 py-3 text-start transition-colors border-b border-white/5 last:border-b-0 flex items-start gap-3 cursor-pointer ${
                  isActive ? 'bg-cyan-400/15' : 'hover:bg-white/5'
                }`}
              >
                <MapPin className="w-4 h-4 text-cyan flex-shrink-0 mt-0.5" aria-hidden="true" />
                <span className="text-sm text-white/80 leading-tight">
                  {result.display_name}
                </span>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
