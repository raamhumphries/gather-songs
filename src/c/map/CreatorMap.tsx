'use client'

import { useEffect, useRef, useState, useMemo } from 'react'
import type { MapCreator } from '@/t/database'
import { MapFilters } from './MapFilters'
import { MapSearch } from './MapSearch'
import { SetLocationModal } from './SetLocationModal'
import { MessageCircle, User } from 'lucide-react'

interface CreatorMapProps {
  creators: MapCreator[]
  currentUserId?: string | null
  isAuthenticated?: boolean
}

// Marker color based on expertise category
function getMarkerColor(tags: string[]): string {
  const categories = {
    singer: ['זמר', 'זמרת', 'ווקליסט', 'קולות'],
    producer: ['מפיק', 'הפקה', 'הנדסת סאונד', 'עורך'],
    musician: ['נגן', 'מוזיקאי', 'גיטריסט', 'תופים', 'בס', 'קלידן'],
    writer: ['כותב', 'מילים', 'מלחין', 'יוצר'],
  }

  if (tags.some((t) => categories.singer.some((c) => t.includes(c))))
    return 'linear-gradient(135deg, #00E5FF, #0BA5FF)'
  if (tags.some((t) => categories.producer.some((c) => t.includes(c))))
    return 'linear-gradient(135deg, #A855F7, #7E22CE)'
  if (tags.some((t) => categories.musician.some((c) => t.includes(c))))
    return 'linear-gradient(135deg, #AAFF00, #84CC16)'
  if (tags.some((t) => categories.writer.some((c) => t.includes(c))))
    return 'linear-gradient(135deg, #FFB800, #F59E0B)'

  return 'linear-gradient(135deg, #00E5FF, #A855F7)' // Default
}

export function CreatorMap({ creators, currentUserId, isAuthenticated }: CreatorMapProps) {
  const mapRef = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<unknown>(null)
  const markersLayerRef = useRef<unknown>(null)

  // Filter state
  const [selectedExpertise, setSelectedExpertise] = useState<string[]>([])
  const [selectedLookingFor, setSelectedLookingFor] = useState<string[]>([])

  // Location setting state
  const [isSetLocationModalOpen, setIsSetLocationModalOpen] = useState(false)
  const [pendingLocation, setPendingLocation] = useState<{ lat: number; lng: number } | null>(null)

  // Extract all available tags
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

  // Filter creators
  const filteredCreators = useMemo(() => {
    if (selectedExpertise.length === 0 && selectedLookingFor.length === 0) {
      return creators
    }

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

  // Initialize map
  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return

    import('leaflet').then((L) => {
      // Fix default icon
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (L.Icon.Default.prototype as any)._getIconUrl
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
        iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
      })

      const map = L.map(mapRef.current!, {
        center: [31.5, 34.8],
        zoom: 8,
        zoomControl: true,
      })

      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '©OpenStreetMap ©CartoDB',
        maxZoom: 19,
      }).addTo(map)

      // Add click handler for setting location (authenticated users only)
      if (isAuthenticated && currentUserId) {
        map.on('click', (e: unknown) => {
          const event = e as { latlng: { lat: number; lng: number } }
          setPendingLocation({ lat: event.latlng.lat, lng: event.latlng.lng })
          setIsSetLocationModalOpen(true)
        })
      }

      // Create markers layer group
      markersLayerRef.current = L.layerGroup().addTo(map)
      mapInstanceRef.current = map
    })

    return () => {
      if (mapInstanceRef.current) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ;(mapInstanceRef.current as any).remove()
        mapInstanceRef.current = null
        markersLayerRef.current = null
      }
    }
  }, [isAuthenticated, currentUserId])

  // Update markers when filtered creators change
  useEffect(() => {
    if (!mapInstanceRef.current || !markersLayerRef.current) return

    import('leaflet').then((L) => {
      // Clear existing markers
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ;(markersLayerRef.current as any).clearLayers()

      // Add filtered markers
      filteredCreators.forEach((creator) => {
        if (!creator.map_lat || !creator.map_lng) return

        const markerColor = getMarkerColor(creator.expertise_tags || [])
        const initial = (creator.display_name || creator.username)?.[0]?.toUpperCase() || '?'

        const icon = L.divIcon({
          html: `<div style="width:40px;height:40px;border-radius:50%;background:${markerColor};border:3px solid rgba(255,255,255,0.3);display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:700;color:white;box-shadow:0 0 16px rgba(0,229,255,0.5);cursor:pointer;transition:transform 0.2s;" onmouseover="this.style.transform='scale(1.15)'" onmouseout="this.style.transform='scale(1)'">${initial}</div>`,
          className: '',
          iconSize: [40, 40],
          iconAnchor: [20, 20],
        })

        const popupContent = `
          <div style="font-family:Heebo,sans-serif;direction:rtl;min-width:220px;max-width:280px">
            ${creator.avatar_url ? `<div style="width:100%;height:120px;background:url('${creator.avatar_url}') center/cover;border-radius:8px;margin-bottom:8px"></div>` : ''}
            <div style="font-weight:700;font-size:16px;color:#fff;margin-bottom:4px">${creator.display_name || creator.username}</div>
            ${creator.city || creator.map_location_label ? `<div style="color:rgba(255,255,255,0.5);font-size:12px;margin-bottom:8px">📍 ${creator.city || creator.map_location_label}</div>` : ''}
            ${creator.bio ? `<div style="color:rgba(255,255,255,0.7);font-size:13px;margin-bottom:8px;line-height:1.4">${creator.bio.length > 100 ? creator.bio.substring(0, 100) + '...' : creator.bio}</div>` : ''}
            ${creator.expertise_tags?.length ? `
              <div style="margin-bottom:8px">
                <div style="color:rgba(0,229,255,0.8);font-size:10px;font-weight:600;margin-bottom:4px;text-transform:uppercase">מומחיות</div>
                <div style="display:flex;flex-wrap:wrap;gap:4px">${creator.expertise_tags.slice(0, 6).map((t: string) => `<span style="background:rgba(0,229,255,0.15);color:#00E5FF;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:500">${t}</span>`).join('')}</div>
              </div>
            ` : ''}
            ${creator.looking_for_tags?.length ? `
              <div style="margin-bottom:12px">
                <div style="color:rgba(168,85,247,0.8);font-size:10px;font-weight:600;margin-bottom:4px;text-transform:uppercase">מחפש/ת</div>
                <div style="display:flex;flex-wrap:wrap;gap:4px">${creator.looking_for_tags.slice(0, 6).map((t: string) => `<span style="background:rgba(168,85,247,0.15);color:#A855F7;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:500">${t}</span>`).join('')}</div>
              </div>
            ` : ''}
            <div style="display:flex;gap:6px;margin-top:12px">
              <a href="/pro/${creator.username}" style="flex:1;display:flex;align-items:center;justify-content:center;gap:6px;background:rgba(0,229,255,0.15);border:1px solid rgba(0,229,255,0.3);color:#00E5FF;padding:8px 12px;border-radius:10px;text-decoration:none;font-size:12px;font-weight:600;transition:all 0.2s" onmouseover="this.style.background='rgba(0,229,255,0.25)'" onmouseout="this.style.background='rgba(0,229,255,0.15)'">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                פרופיל
              </a>
              ${isAuthenticated && currentUserId !== creator.id ? `
                <a href="/messages?to=${creator.id}" style="flex:1;display:flex;align-items:center;justify-content:center;gap:6px;background:rgba(168,85,247,0.15);border:1px solid rgba(168,85,247,0.3);color:#A855F7;padding:8px 12px;border-radius:10px;text-decoration:none;font-size:12px;font-weight:600;transition:all 0.2s" onmouseover="this.style.background='rgba(168,85,247,0.25)'" onmouseout="this.style.background='rgba(168,85,247,0.15)'">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                  שלח הודעה
                </a>
              ` : !isAuthenticated ? `
                <a href="/?auth=login" title="התחבר/י כדי לשלוח הודעה — ההרשמה חינמית ומסירה את החסימה" style="flex:1;display:flex;align-items:center;justify-content:center;gap:6px;background:rgba(0,229,255,0.08);border:1px solid rgba(0,229,255,0.25);color:#00E5FF;padding:8px 12px;border-radius:10px;text-decoration:none;font-size:11px;font-weight:600;transition:all 0.2s" onmouseover="this.style.background='rgba(0,229,255,0.18)'" onmouseout="this.style.background='rgba(0,229,255,0.08)'">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                  התחבר/י ליצירת קשר
                </a>
              ` : ''}
            </div>
          </div>
        `

        const popup = L.popup({
          className: 'creator-popup',
          maxWidth: 300,
          minWidth: 220,
        }).setContent(popupContent)

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        L.marker([creator.map_lat, creator.map_lng], { icon }).bindPopup(popup).addTo(markersLayerRef.current as any)
      })

      // Fit bounds to show all filtered markers
      if (filteredCreators.length > 0) {
        const bounds = L.latLngBounds(
          filteredCreators
            .filter((c) => c.map_lat && c.map_lng)
            .map((c) => [c.map_lat, c.map_lng] as [number, number])
        )
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ;(mapInstanceRef.current as any).fitBounds(bounds, { padding: [50, 50], maxZoom: 12 })
      }
    })
  }, [filteredCreators, isAuthenticated, currentUserId])

  // Handle location search result
  const handleLocationSelect = (lat: number, lng: number, bounds?: [number, number, number, number]) => {
    if (!mapInstanceRef.current) return

    import('leaflet').then((L) => {
      if (bounds) {
        // Zoom to bounding box
        const leafletBounds = L.latLngBounds(
          [bounds[0], bounds[2]], // southwest
          [bounds[1], bounds[3]]  // northeast
        )
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ;(mapInstanceRef.current as any).fitBounds(leafletBounds, { padding: [50, 50] })
      } else {
        // Just center on point
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ;(mapInstanceRef.current as any).setView([lat, lng], 13)
      }
    })
  }

  const handleClearFilters = () => {
    setSelectedExpertise([])
    setSelectedLookingFor([])
  }

  const handleLocationSaved = () => {
    // Reload the page to show the updated location
    window.location.reload()
  }

  return (
    <div className="relative">
      {/* Map Container */}
      <div ref={mapRef} className="w-full rounded-2xl overflow-hidden" style={{ height: '75vh', minHeight: 500 }} />

      {/* Filters */}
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

      {/* Search */}
      <MapSearch onLocationSelect={handleLocationSelect} />

      {/* Bottom Info Bar */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 glass rounded-xl px-4 py-2 text-sm text-white/60 flex items-center gap-2">
        <User className="w-4 h-4" />
        <span>
          {filteredCreators.length} {filteredCreators.length === 1 ? 'יוצר' : 'יוצרים'} על המפה
        </span>
      </div>

      {/* Click Hint */}
      {isAuthenticated && currentUserId ? (
        <div className="absolute bottom-4 right-4 glass rounded-xl px-3 py-2 text-xs text-white/40 max-w-xs">
          💡 לחץ על המפה כדי לקבוע את המיקום שלך
        </div>
      ) : (
        <a
          href="/?auth=register"
          className="absolute bottom-4 right-4 glass rounded-xl px-3 py-2 text-xs text-cyan-200 max-w-xs hover:bg-white/10 transition-colors border border-cyan-400/20"
          title="הירשמ/י כדי להופיע על המפה וליצור קשר עם יוצרים — ההרשמה חינמית"
        >
          ✨ הירשמ/י כדי להופיע על המפה וליצור קשר עם יוצרים
        </a>
      )}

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
