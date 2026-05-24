'use client'

import { useState } from 'react'
import { Star } from 'lucide-react'
import { cn } from '@/lib/utils'

interface StarRatingProps {
  value?: number
  onChange?: (v: number) => void
  readonly?: boolean
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

export function StarRating({ value = 0, onChange, readonly = false, size = 'md', className }: StarRatingProps) {
  const [hovered, setHovered] = useState(0)
  const sizes = { sm: 'w-3 h-3', md: 'w-5 h-5', lg: 'w-6 h-6' }

  return (
    <div className={cn('flex gap-0.5', className)} dir="ltr">
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = (hovered || value) >= star
        return (
          <button
            key={star}
            type="button"
            disabled={readonly}
            onClick={() => onChange?.(star)}
            onMouseEnter={() => !readonly && setHovered(star)}
            onMouseLeave={() => !readonly && setHovered(0)}
            className={cn('transition-colors', readonly ? 'cursor-default' : 'cursor-pointer hover:scale-110')}
          >
            <Star
              className={cn(sizes[size], 'transition-colors', filled ? 'fill-amber-400 text-amber-400' : 'text-white/20')}
            />
          </button>
        )
      })}
    </div>
  )
}
