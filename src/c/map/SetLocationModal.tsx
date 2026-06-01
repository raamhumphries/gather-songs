'use client'

import { X, MapPin, Loader2 } from 'lucide-react'
import { useState, useEffect, useCallback, useId } from 'react'
import { createClient } from '@/lib/sb/client'
import { reverseGeocodeIsrael } from '@/lib/geo'

interface SetLocationModalProps {
  isOpen: boolean
  onClose: () => void
  lat: number
  lng: number
  userId: string
  onSuccess?: () => void
}

export function SetLocationModal({
  isOpen,
  onClose,
  lat,
  lng,
  userId,
  onSuccess,
}: SetLocationModalProps) {
  const [locationLabel, setLocationLabel] = useState('')
  const [detectedCity, setDetectedCity] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isFetchingAddress, setIsFetchingAddress] = useState(false)
  const [error, setError] = useState('')

  const baseId = useId()
  const titleId = `${baseId}-title`
  const labelInputId = `${baseId}-label-input`
  const labelHelpId = `${baseId}-label-help`
  const errorId = `${baseId}-error`

  // Close on Escape — WCAG 2.4.3 / standard modal expectation.
  useEffect(() => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, onClose])

  const fetchAddressFromCoords = useCallback(async () => {
    setIsFetchingAddress(true)
    try {
      const result = await reverseGeocodeIsrael(lat, lng)
      if (result) {
        setLocationLabel(result.label || '')
        setDetectedCity(result.city ?? null)
      }
    } finally {
      setIsFetchingAddress(false)
    }
  }, [lat, lng])

  // Fetch address whenever the modal opens at a new location
  useEffect(() => {
    if (isOpen) {
      fetchAddressFromCoords()
    } else {
      // Reset when closing so a fresh open doesn't show stale data
      setLocationLabel('')
      setDetectedCity(null)
      setError('')
    }
  }, [isOpen, fetchAddressFromCoords])

  const handleSaveLocation = async () => {
    setIsLoading(true)
    setError('')

    try {
      const supabase = createClient()

      // Persist the pin to the profile as the creator's approximate location.
      // Include the detected city when available so it also shows in profile
      // details (a map pin == approximate location in the profile).
      const payload: Record<string, unknown> = {
        map_lat: lat,
        map_lng: lng,
        map_location_label: locationLabel || null,
        show_on_map: true,
      }
      if (detectedCity) payload.city = detectedCity

      const { error: updateError } = await supabase
        .from('profiles')
        .update(payload as never)
        .eq('id', userId)

      if (updateError) throw updateError

      onSuccess?.()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'שגיאה בשמירת המיקום')
    } finally {
      setIsLoading(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center p-4">
      {/* Backdrop — aria-hidden so AT skips it and just sees the dialog. */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="glass-lg rounded-2xl p-6 w-full max-w-md relative z-10 space-y-4"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-cyan" aria-hidden="true" />
            <h3 id={titleId} className="font-bold text-lg text-white">קביעת מיקום</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="סגור חלון"
            className="w-8 h-8 rounded-lg glass flex items-center justify-center hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Content */}
        <div className="space-y-4">
          <div>
            <p className="text-sm text-white/70 mb-2">
              הנקודה שבחרת במפה תוצג כמיקום שלך. משתמשים אחרים יוכלו לראות אותך במפת היוצרים.
            </p>
            <div className="glass rounded-xl p-3 text-sm space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-white/65">קואורדינטות:</span>
                <span className="text-cyan font-mono" dir="ltr">
                  {lat.toFixed(5)}, {lng.toFixed(5)}
                </span>
              </div>
              {isFetchingAddress ? (
                <div className="flex items-center gap-2" role="status" aria-live="polite">
                  <Loader2 className="w-3 h-3 text-cyan animate-spin" aria-hidden="true" />
                  <span className="text-white/65 text-xs">מחפש כתובת...</span>
                </div>
              ) : locationLabel ? (
                <div className="flex items-start gap-2">
                  <span className="text-white/65">כתובת:</span>
                  <span className="text-white/80 flex-1">{locationLabel}</span>
                </div>
              ) : null}
            </div>
          </div>

          {/* Custom Location Label */}
          <div>
            <label htmlFor={labelInputId} className="section-label mb-2 block">תיאור מיקום (אופציונלי)</label>
            <input
              id={labelInputId}
              type="text"
              value={locationLabel}
              onChange={(e) => setLocationLabel(e.target.value)}
              placeholder="לדוגמה: תל אביב, רמת גן..."
              className="input-glass"
              disabled={isLoading}
              aria-describedby={labelHelpId}
              aria-invalid={!!error}
            />
            <p id={labelHelpId} className="text-xs text-white/65 mt-1">
              תיאור זה יוצג למשתמשים אחרים במפה
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div
              id={errorId}
              role="alert"
              aria-live="assertive"
              className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-sm text-red-400"
            >
              {error}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-2 pt-2">
          <button
            onClick={onClose}
            disabled={isLoading}
            className="flex-1 btn-ghost py-2.5"
          >
            ביטול
          </button>
          <button
            onClick={handleSaveLocation}
            disabled={isLoading}
            className="flex-1 btn-cyan py-2.5"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>שומר...</span>
              </>
            ) : (
              'שמור מיקום'
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
