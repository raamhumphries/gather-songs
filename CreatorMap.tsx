'use client'

import { useEffect, useRef } from 'react'
import type { MapCreator } from '@/types/database'

interface CreatorMapProps {
  creators: MapCreator[]
}

export function CreatorMap({ creators }: CreatorMapProps) {
  const mapRef = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<unknown>(null)

  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return

    // Dynamic import to avoid SSR issues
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

      creators.forEach((creator) => {
        if (!creator.location_lat || !creator.location_lng) return

        const icon = L.divIcon({
          html: `<div style="width:36px;height:36px;border-radius:50%;background:linear-gradient(135deg,#00E5FF,#A855F7);border:2px solid rgba(255,255,255,0.3);display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;color:white;box-shadow:0 0 12px rgba(0,229,255,0.4)">${(creator.display_name || creator.username)?.[0]?.toUpperCase()}</div>`,
          className: '',
          iconSize: [36, 36],
          iconAnchor: [18, 18],
        })

        const popup = L.popup({ className: 'creator-popup' }).setContent(`
          <div style="font-family:Heebo,sans-serif;direction:rtl;min-width:180px">
            <div style="font-weight:700;color:#fff;margin-bottom:4px">${creator.display_name || creator.username}</div>
            ${creator.city ? `<div style="color:rgba(255,255,255,0.5);font-size:12px;margin-bottom:8px">📍 ${creator.city}</div>` : ''}
            ${creator.expertise_tags?.length ? `<div style="display:flex;flex-wrap:wrap;gap:4px">${creator.expertise_tags.slice(0, 4).map((t: string) => `<span style="background:rgba(0,229,255,0.15);color:#00E5FF;padding:2px 8px;border-radius:999px;font-size:11px">${t}</span>`).join('')}</div>` : ''}
            <a href="/profile/${creator.username}" style="display:block;margin-top:10px;background:rgba(0,229,255,0.2);color:#00E5FF;padding:6px 12px;border-radius:8px;text-align:center;text-decoration:none;font-size:12px">צפה בפרופיל</a>
          </div>
        `)

        L.marker([creator.location_lat, creator.location_lng], { icon })
          .bindPopup(popup)
          .addTo(map)
      })

      mapInstanceRef.current = map
    })

    return () => {
      if (mapInstanceRef.current) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ;(mapInstanceRef.current as any).remove()
        mapInstanceRef.current = null
      }
    }
  }, [creators])

  return (
    <div className="relative">
      <div ref={mapRef} className="w-full rounded-2xl overflow-hidden" style={{ height: '70vh', minHeight: 400 }} />
      <div className="absolute bottom-4 right-4 glass rounded-xl px-3 py-2 text-sm text-white/60">
        {creators.filter((c) => c.location_lat).length} יוצרים על המפה
      </div>
    </div>
  )
}
