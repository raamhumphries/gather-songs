'use client'

import { X, Filter } from 'lucide-react'
import { useState } from 'react'

interface MapFiltersProps {
  availableExpertiseTags: string[]
  availableLookingForTags: string[]
  selectedExpertise: string[]
  selectedLookingFor: string[]
  onExpertiseChange: (tags: string[]) => void
  onLookingForChange: (tags: string[]) => void
  onClearFilters: () => void
  filteredCount: number
  totalCount: number
}

export function MapFilters({
  availableExpertiseTags,
  availableLookingForTags,
  selectedExpertise,
  selectedLookingFor,
  onExpertiseChange,
  onLookingForChange,
  onClearFilters,
  filteredCount,
  totalCount,
}: MapFiltersProps) {
  const [isOpen, setIsOpen] = useState(false)

  const toggleExpertiseTag = (tag: string) => {
    if (selectedExpertise.includes(tag)) {
      onExpertiseChange(selectedExpertise.filter((t) => t !== tag))
    } else {
      onExpertiseChange([...selectedExpertise, tag])
    }
  }

  const toggleLookingForTag = (tag: string) => {
    if (selectedLookingFor.includes(tag)) {
      onLookingForChange(selectedLookingFor.filter((t) => t !== tag))
    } else {
      onLookingForChange([...selectedLookingFor, tag])
    }
  }

  const hasActiveFilters = selectedExpertise.length > 0 || selectedLookingFor.length > 0

  return (
    <div className="absolute top-4 left-4 z-[1000] max-w-sm">
      {/* Filter Toggle Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`glass px-4 py-2.5 rounded-xl font-semibold text-sm flex items-center gap-2 transition-all ${
          hasActiveFilters ? 'border-cyan/40 bg-cyan-dim' : ''
        }`}
      >
        <Filter className="w-4 h-4" />
        <span>סינון יוצרים</span>
        {hasActiveFilters && (
          <span className="bg-cyan text-black px-2 py-0.5 rounded-full text-xs font-bold">
            {selectedExpertise.length + selectedLookingFor.length}
          </span>
        )}
      </button>

      {/* Filter Panel */}
      {isOpen && (
        <div className="glass-lg mt-2 p-4 rounded-2xl space-y-4 max-h-[70vh] overflow-y-auto">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div>
              <h3 className="font-bold text-white">סינון יוצרים</h3>
              <p className="text-xs text-white/50 mt-0.5">
                מציג {filteredCount} מתוך {totalCount} יוצרים
              </p>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="w-8 h-8 rounded-lg glass flex items-center justify-center hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Expertise Tags */}
          <div>
            <label className="section-label mb-2 block">תחומי מומחיות</label>
            <div className="flex flex-wrap gap-2">
              {availableExpertiseTags.length === 0 ? (
                <p className="text-xs text-white/30">אין תגיות זמינות</p>
              ) : (
                availableExpertiseTags.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => toggleExpertiseTag(tag)}
                    className={`badge transition-all ${
                      selectedExpertise.includes(tag)
                        ? 'bg-cyan-dim border-cyan/30 text-cyan'
                        : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {tag}
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Looking For Tags */}
          <div>
            <label className="section-label mb-2 block">מחפש/ת</label>
            <div className="flex flex-wrap gap-2">
              {availableLookingForTags.length === 0 ? (
                <p className="text-xs text-white/30">אין תגיות זמינות</p>
              ) : (
                availableLookingForTags.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => toggleLookingForTag(tag)}
                    className={`badge transition-all ${
                      selectedLookingFor.includes(tag)
                        ? 'bg-violet-dim border-violet/30 text-violet'
                        : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {tag}
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Clear Filters Button */}
          {hasActiveFilters && (
            <button
              onClick={onClearFilters}
              className="w-full btn-ghost text-sm py-2 flex items-center justify-center gap-2"
            >
              <X className="w-4 h-4" />
              <span>נקה סינון</span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}
