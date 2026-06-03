'use client'

import { Search, MapPin, Loader2 } from 'lucide-react'
import { useState, useRef, useEffect } from 'react'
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
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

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
        const data = await response.json()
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

  const handleResultClick = (result: SearchResult) => {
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
  }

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
        results land they've already been quiet for ~300ms.
        Note: the rare edge case "search returned 0 results when the
        previous state was also 0" stays silent (count unchanged);
        the visible empty dropdown is the only feedback there. That
        path requires going from a <2-char query to a >=2-char query
        that yields nothing, which is uncommon enough not to warrant
        a separate counter.
      */}
      <ResultsAnnouncer
        count={results.length}
        messageKey="a11y.results.map_search_count"
        zeroMessageKey="a11y.results.map_search_count_zero"
        debounceMs={150}
      />

      <div className="relative">
        {/* Search Input */}
        <div className="relative glass rounded-xl overflow-hidden">
          {/* v0.11.57 — `right-3` → `start-3` (Tailwind logical property).
              The icon belongs at the leading edge of the input regardless
              of locale: in RTL that's the right side, in LTR the left. */}
          <div className="absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none">
            {isSearching ? (
              <Loader2 className="w-4 h-4 text-cyan animate-spin" />
            ) : (
              <Search className="w-4 h-4 text-white/60" />
            )}
          </div>
          <input
            type="text"
            value={query}
            onChange={(e) => handleInputChange(e.target.value)}
            onFocus={() => {
              if (results.length > 0) setIsOpen(true)
            }}
            placeholder={t('map.search_placeholder')}
            className="w-full ps-10 pe-4 py-2.5 bg-transparent border-none outline-none text-sm font-medium text-white placeholder:text-white/60"
          />
        </div>

        {/* Results Dropdown */}
        {isOpen && results.length > 0 && (
          <div className="glass-lg mt-2 rounded-xl overflow-hidden max-h-80 overflow-y-auto">
            {results.map((result, index) => (
              <button
                key={index}
                onClick={() => handleResultClick(result)}
                className="w-full px-4 py-3 text-start hover:bg-white/5 transition-colors border-b border-white/5 last:border-b-0 flex items-start gap-3"
              >
                <MapPin className="w-4 h-4 text-cyan flex-shrink-0 mt-0.5" />
                <span className="text-sm text-white/80 leading-tight">
                  {result.display_name}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
