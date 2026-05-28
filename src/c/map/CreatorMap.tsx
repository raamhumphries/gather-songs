'use client'

import { useEffect, useRef, useState, useMemo, useCallback } from 'react'
import type { MapCreator } from '@/t/database'
import { MapFilters } from './MapFilters'
import { MapSearch } from './MapSearch'
import { SetLocationModal } from './SetLocationModal'
import { MapPin, User, Search } from 'lucide-react'

interface CreatorMapProps {
  creators: MapCreator[]
  currentUserId?: string | null
  isAuthenticated?: boolean
}

type MarkerCategory = 'singer' | 'producer' | 'musician' | 'writer' | 'other'

const CATEGORY_KEYWORDS: Record<Exclude<MarkerCategory, 'other'>, string[]> = {
  singer: ['זמר', 'זמרת', 'ווקליסט', 'קולות', 'בק-וקאל', 'וקאל'],
  producer: ['מפיק', 'הפקה', 'הנדסת סאונד', 'עורך', 'מיקס', 'מאסטרינג'],
  musician: ['נגן', 'מוזיקאי', 'גיטריסט', 'תופ', 'בס', 'קליד', 'פסנתר', 'כנר', 'תווים'],
  writer: ['כותב', 'מילים', 'מלחין', 'מחבר', 'יוצר'],
}

const CATEGORY_GRADIENT: Record<MarkerCategory, string> = {
  singer: 'linear-gradient(135deg, #00E5FF, #0BA5FF)',
  producer: 'linear-gradient(135deg, #A855F7, #7E22CE)',
  musician: 'linear-gradient(135deg, #AAFF00, #84CC16)',
  writer: 'linear-gradient(135deg, #FFB800, #F59E0B)',
  other: 'linear-gradient(135deg, #00E5FF, #A855F7)',
}

const CATEGORY_LABEL: Record<MarkerCategory, string> = {
  singer: 'זמרים',
  producer: 'מפיקים',
  musician: 'נגנים',
  writer: 'כותבים',
  other: 'אחר',
}

function categoryOf(tags: string[]): MarkerCategory {
  for (const cat of ['singer', 'producer', 'musician', 'writer'] as const) {
    if (tags.some((t) => CATEGORY_KEYWORDS[cat].some((k) => t.includes(k)))) return cat
  }
  return 'other'
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function buildPopupHtml(
  creator: MapCreator,
  isAuthenticated: boolean,
  currentUserId?: string | null
): string {
  const name = escapeHtml(creator.display_name || creator.username)
  const loc = creator.city || creator.map_location_label
  const bio = creator.bio
    ? escapeHtml(creator.bio.length > 100 ? creator.bio.slice(0, 100) + '...' : creator.bio)
    : ''
  const expertise = (creator.expertise_tags || []).slice(0, 6)
  const lookingFor = (creator.looking_for_tags || []).slice(0, 6)

  return `
    <div style="font-family:Heebo,sans-serif;direction:rtl;min-width:220px;max-width:280px">
      ${creator.avatar_url ? `<div style="width:100%;height:120px;background:url('${escapeHtml(creator.avatar_url)}') center/cover;border-radius:8px;margin-bottom:8px"></div>` : ''}
      <div style="font-weight:700;font-size:16px;color:#fff;margin-bottom:4px">${name}</div>
      ${loc ? `<div style="color:rgba(255,255,255,0.5);font-size:12px;margin-bottom:8px">📍 ${escapeHtml(loc)}</div>` : ''}
      ${bio ? `<div style="color:rgba(255,255,255,0.7);font-size:13px;margin-bottom:8px;line-height:1.4">${bio}</div>` : ''}
      ${expertise.length ? `
        <div style="margin-bottom:8px">
          <div style="color:rgba(0,229,255,0.8);font-size:10px;font-weight:600;margin-bottom:4px">מומחיות</div>
          <div style="display:flex;flex-wrap:wrap;gap:4px">${expertise.map((t) => `<span style="background:rgba(0,229,255,0.15);color:#00E5FF;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:500">${escapeHtml(t)}</span>`).join('')}</div>
        </div>` : ''}
      ${lookingFor.length ? `
        <div style="margin-bottom:12px">
          <div style="color:rgba(168,85,247,0.8);font-size:10px;font-weight:600;margin-bottom:4px">מחפש/ת</div>
          <div style="display:flex;flex-wrap:wrap;gap:4px">${lookingFor.map((t) => `<span style="background:rgba(168,85,247,0.15);color:#A855F7;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:500">${escapeHtml(t)}</span>`).join('')}</div>
        </div>` : ''}
      <div style="display:flex;gap:6px;margin-top:12px">
        <a href="/pro/${encodeURIComponent(creator.username)}" style="flex:1;display:flex;align-items:center;justify-content:center;gap:6px;background:rgba(0,229,255,0.15);border:1px solid rgba(0,229,255,0.3);color:#00E5FF;padding:8px 12px;border-radius:10px;text-decoration:none;font-size:12px;font-weight:600">פרופיל</a>
        ${isAuthenticated && currentUserId !== creator.id
          ? `<a href="/inbox?to=${creator.id}" style="flex:1;display:flex;align-items:center;justify-content:center;gap:6px;background:rgba(168,85,247,0.15);border:1px solid rgba(168,85,247,0.3);color:#A855F7;padding:8px 12px;border-radius:10px;text-decoration:none;font-size:12px;font-weight:600">שלח הודעה</a>`
          : !isAuthenticated
          ? `<a href="/?auth=login&reason=contact" title="התחבר/י כדי לשלוח הודעה — ההרשמה חינמית ומסירה את החסימה" style="flex:1;display:flex;align-items:center;justify-content:center;gap:6px;background:rgba(0,229,255,0.08);border:1px solid rgba(0,229,255,0.25);color:#00E5FF;padding:8px 12px;border-radius:10px;text-decoration:none;font-size:11px;font-weight:600">התחבר/י ליצירת קשר</a>`
          : ''}
      </div>
    </div>`
}

export function CreatorMap({ creators, currentUserId, isAuthenticated }: CreatorMapProps) {
  const mapRef = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<unknown>(null)
  const markersLayerRef = useRef<unknown>(null)
  const markersByIdRef = useRef<Record<string, unknown>>({})

  const [selectedExpertise, setSelectedExpertise] = useState<string[]>([])
  const [selectedLookingFor, setSelectedLookingFor] = useState<string[]>([])
  const [selectedCreatorId, setSelectedCreatorId] = useState<string | null>(null)

  const [isSetLocationModalOpen, setIsSetLocationModalOpen] = useState(false)
  const [pendingLocation, setPendingLocation] = useState<{ lat: number; lng: number } | null>(null)

  const { allExpertiseTags, allLookingForTags } = useMemo(() => {
    const expertiseSet = new Set<string>()
    const lookingForSet = new Set<string>()
    creators.forEach((creator) => {
      creator.expertise_tags?.forEach((tag) => expertiseSet.add(tag))
      creator.looking_for_tags?.forEach((tag) => lookingForSet.add(tag))
    })
    return {
      allExpertiseTags: Array.from(expertiseSet).sort(),
      allLookingForTags: Array.from(lookingForSet).sort(),
    }
  }, [creators])

  const filteredCreators = useMemo(() => {
    if (selectedExpertise.length === 0 && selectedLookingFor.length === 0) return creators
    return creators.filter((creator) => {
      const matchesExpertise =
        selectedExpertise.length === 0 ||
        selectedExpertise.some((tag) => creator.expertise_tags?.includes(tag))
      const matchesLookingFor =
        selectedLookingFor.length === 0 ||
        selectedLookingFor.some((tag) => creator.looking_for_tags?.includes(tag))
      return matchesExpertise && matchesLookingFor
    })
  }, [creators, selectedExpertise, selectedLookingFor])

  // Initialize map once
  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return

    let cancelled = false
    import('leaflet').then((L) => {
      if (cancelled || !mapRef.current) return
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (L.Icon.Default.prototype as any)._getIconUrl
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
        iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
      })

      const map = L.map(mapRef.current, { center: [31.5, 34.8], zoom: 8, zoomControl: true })
      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '©OpenStreetMap ©CartoDB',
        maxZoom: 19,
      }).addTo(map)

      if (isAuthenticated && currentUserId) {
        map.on('click', (e: unknown) => {
          const event = e as { latlng: { lat: number; lng: number } }
          setPendingLocation({ lat: event.latlng.lat, lng: event.latlng.lng })
          setIsSetLocationModalOpen(true)
        })
      }

      markersLayerRef.current = L.layerGroup().addTo(map)
      mapInstanceRef.current = map
    })

    return () => {
      cancelled = true
      if (mapInstanceRef.current) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ;(mapInstanceRef.current as any).remove()
        mapInstanceRef.current = null
        markersLayerRef.current = null
        markersByIdRef.current = {}
      }
    }
  }, [isAuthenticated, currentUserId])

  // Rebuild markers when the filtered set changes
  useEffect(() => {
    if (!mapInstanceRef.current || !markersLayerRef.current) return

    import('leaflet').then((L) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ;(markersLayerRef.current as any).clearLayers()
      markersByIdRef.current = {}

      filteredCreators.forEach((creator) => {
        if (!Number.isFinite(creator.map_lat) || !Number.isFinite(creator.map_lng)) return

        const gradient = CATEGORY_GRADIENT[categoryOf(creator.expertise_tags || [])]
        const initial = (creator.display_name || creator.username)?.[0]?.toUpperCase() || '?'

        const icon = L.divIcon({
          html: `<div style="width:40px;height:40px;border-radius:50%;background:${gradient};border:3px solid rgba(255,255,255,0.3);display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:700;color:white;box-shadow:0 0 16px rgba(0,229,255,0.5);cursor:pointer">${initial}</div>`,
          className: '',
          iconSize: [40, 40],
          iconAnchor: [20, 20],
        })

        const popup = L.popup({ className: 'creator-popup', maxWidth: 300, minWidth: 220 }).setContent(
          buildPopupHtml(creator, !!isAuthenticated, currentUserId)
        )

        const marker = L.marker([creator.map_lat, creator.map_lng], { icon }).bindPopup(popup)
        marker.on('click', () => setSelectedCreatorId(creator.id))
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        marker.addTo(markersLayerRef.current as any)
        markersByIdRef.current[creator.id] = marker
      })

      if (filteredCreators.length > 0) {
        const bounds = L.latLngBounds(
          filteredCreators.map((c) => [c.map_lat, c.map_lng] as [number, number])
        )
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ;(mapInstanceRef.current as any).fitBounds(bounds, { padding: [50, 50], maxZoom: 12 })
      }
    })
  }, [filteredCreators, isAuthenticated, currentUserId])

  const focusCreator = useCallback((creator: MapCreator) => {
    const map = mapInstanceRef.current
    if (!map) return
    setSelectedCreatorId(creator.id)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(map as any).flyTo([creator.map_lat, creator.map_lng], 13, { duration: 0.8 })
    const marker = markersByIdRef.current[creator.id]
    if (marker) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      setTimeout(() => (marker as any).openPopup(), 350)
    }
  }, [])

  const handleLocationSelect = useCallback(
    (lat: number, lng: number, bounds?: [number, number, number, number]) => {
      const map = mapInstanceRef.current
      if (!map) return
      import('leaflet').then((L) => {
        if (bounds) {
          const leafletBounds = L.latLngBounds([bounds[0], bounds[2]], [bounds[1], bounds[3]])
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          ;(map as any).fitBounds(leafletBounds, { padding: [50, 50] })
        } else {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          ;(map as any).setView([lat, lng], 13)
        }
      })
    },
    []
  )

  const handleClearFilters = () => {
    setSelectedExpertise([])
    setSelectedLookingFor([])
  }

  const handleLocationSaved = () => window.location.reload()

  const usedCategories = useMemo(() => {
    const set = new Set<MarkerCategory>()
    filteredCreators.forEach((c) => set.add(categoryOf(c.expertise_tags || [])))
    return Array.from(set)
  }, [filteredCreators])

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Map column */}
      <div className="lg:col-span-2 relative">
        <div
          ref={mapRef}
          className="w-full rounded-2xl overflow-hidden"
          style={{ height: '70vh', minHeight: 460 }}
        />

        <MapFilters
          availableExpertiseTags={allExpertiseTags}
          availableLookingForTags={allLookingForTags}
          selectedExpertise={selectedExpertise}
          selectedLookingFor={selectedLookingFor}
          onExpertiseChange={setSelectedExpertise}
          onLookingForChange={setSelectedLookingFor}
          onClearFilters={handleClearFilters}
          filteredCount={filteredCreators.length}
          totalCount={creators.length}
        />

        <MapSearch onLocationSelect={handleLocationSelect} />

        {/* Legend */}
        {usedCategories.length > 0 && (
          <div className="absolute bottom-4 left-4 z-[1000] glass rounded-xl px-3 py-2 flex flex-wrap gap-x-3 gap-y-1 max-w-[60%]">
            {usedCategories.map((cat) => (
              <span key={cat} className="flex items-center gap-1.5 text-[11px] text-white/60">
                <span
                  className="inline-block w-2.5 h-2.5 rounded-full"
                  style={{ background: CATEGORY_GRADIENT[cat] }}
                />
                {CATEGORY_LABEL[cat]}
              </span>
            ))}
          </div>
        )}

        {/* Click hint / register prompt */}
        {isAuthenticated && currentUserId ? (
          <div className="absolute bottom-4 right-4 z-[1000] glass rounded-xl px-3 py-2 text-xs text-white/40 max-w-xs">
            💡 לחץ על המפה כדי לקבוע את המיקום שלך
          </div>
        ) : (
          <a
            href="/?auth=register&reason=map"
            className="absolute bottom-4 right-4 z-[1000] glass rounded-xl px-3 py-2 text-xs text-cyan-200 max-w-xs hover:bg-white/10 transition-colors border border-cyan-400/20"
            title="הירשמ/י כדי להופיע על המפה וליצור קשר עם יוצרים — ההרשמה חינמית"
          >
            ✨ הירשמ/י כדי להופיע על המפה
          </a>
        )}
      </div>

      {/* Creator list column */}
      <div className="lg:col-span-1">
        <div
          className="glass rounded-2xl p-3 flex flex-col"
          style={{ height: '70vh', minHeight: 460 }}
        >
          <div className="flex items-center justify-between px-1 pb-3 mb-1 border-b border-white/5">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <User className="w-4 h-4 text-cyan-400" />
              {filteredCreators.length} {filteredCreators.length === 1 ? 'יוצר' : 'יוצרים'}
            </h2>
            {(selectedExpertise.length > 0 || selectedLookingFor.length > 0) && (
              <button
                onClick={handleClearFilters}
                className="text-xs text-cyan-300 hover:text-cyan-200 transition-colors"
              >
                נקה סינון
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 pr-0.5">
            {filteredCreators.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4 gap-3">
                <Search className="w-8 h-8 text-white/20" />
                <p className="text-sm text-white/50">
                  {creators.length === 0
                    ? 'עדיין אין יוצרים על המפה. היה/י הראשון/ה להופיע!'
                    : 'אין יוצרים שתואמים את הסינון. נסה/י להרחיב את החיפוש.'}
                </p>
              </div>
            ) : (
              filteredCreators.map((creator) => {
                const cat = categoryOf(creator.expertise_tags || [])
                const isSelected = selectedCreatorId === creator.id
                return (
                  <button
                    key={creator.id}
                    onClick={() => focusCreator(creator)}
                    className={`w-full text-right rounded-xl p-3 border transition-all ${
                      isSelected
                        ? 'bg-cyan-400/10 border-cyan-400/40'
                        : 'bg-white/[0.03] border-white/5 hover:bg-white/[0.06] hover:border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      {creator.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={creator.avatar_url}
                          alt=""
                          className="w-10 h-10 rounded-full object-cover flex-shrink-0"
                        />
                      ) : (
                        <span
                          className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0"
                          style={{ background: CATEGORY_GRADIENT[cat] }}
                        >
                          {(creator.display_name || creator.username)?.[0]?.toUpperCase() || '?'}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-white truncate">
                          {creator.display_name || creator.username}
                        </p>
                        {(creator.city || creator.map_location_label) && (
                          <p className="text-xs text-white/40 flex items-center gap-1 truncate">
                            <MapPin className="w-3 h-3 flex-shrink-0" />
                            {creator.city || creator.map_location_label}
                          </p>
                        )}
                      </div>
                    </div>

                    {creator.expertise_tags && creator.expertise_tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {creator.expertise_tags.slice(0, 3).map((t) => (
                          <span
                            key={t}
                            className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-400/10 text-cyan-300"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                    {creator.looking_for_tags && creator.looking_for_tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {creator.looking_for_tags.slice(0, 3).map((t) => (
                          <span
                            key={t}
                            className="text-[10px] px-2 py-0.5 rounded-full bg-violet-400/10 text-violet-300"
                          >
                            מחפש/ת: {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </button>
                )
              })
            )}
          </div>
        </div>
      </div>

      {/* Set Location Modal */}
      {pendingLocation && (
        <SetLocationModal
          isOpen={isSetLocationModalOpen}
          onClose={() => {
            setIsSetLocationModalOpen(false)
            setPendingLocation(null)
          }}
          lat={pendingLocation.lat}
          lng={pendingLocation.lng}
          userId={currentUserId!}
          onSuccess={handleLocationSaved}
        />
      )}
    </div>
  )
}
