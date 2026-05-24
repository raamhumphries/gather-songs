import type { SongType, ReadinessType, ContractType } from '@/types/database'

// ─── Song Type Labels (Hebrew) ─────────────────────────────

export const SONG_TYPE_LABELS: Record<SongType, string> = {
  complete_song: 'שיר מלא',
  lyrics_only:   'מילים בלבד',
  melody_only:   'מנגינה בלבד',
}

// ─── Readiness Level Labels (Hebrew) ──────────────────────

export const READINESS_LABELS: Record<ReadinessType, string> = {
  draft:       'טיוטה',
  in_progress: 'בעבודה',
  demo:        'דמו',
  ready:       'מוכן',
}

export const READINESS_COLORS: Record<ReadinessType, string> = {
  draft:       'text-text-muted border-text-muted/30 bg-text-muted/10',
  in_progress: 'text-amber-DEFAULT border-amber-DEFAULT/30 bg-amber-dim',
  demo:        'text-violet-DEFAULT border-violet-DEFAULT/30 bg-violet-dim',
  ready:       'text-lime-DEFAULT border-lime-DEFAULT/30 bg-lime-dim',
}

// ─── Contract Type Labels and Descriptions (Hebrew) ────────

export const CONTRACT_LABELS: Record<ContractType, string> = {
  A: 'חוזה A — היוצר הראשי',
  B: 'חוזה B — שיתוף שווה',
  C: 'חוזה C — מפיק מוביל',
  D: 'חוזה D — שיתוף פתוח',
  E: 'חוזה E — ביצוע בלבד',
}

export const CONTRACT_SHORT_LABELS: Record<ContractType, string> = {
  A: 'חוזה A',
  B: 'חוזה B',
  C: 'חוזה C',
  D: 'חוזה D',
  E: 'חוזה E',
}

export const CONTRACT_COLORS: Record<ContractType, string> = {
  A: 'text-cyan-DEFAULT border-cyan-DEFAULT/30 bg-cyan-dim',
  B: 'text-lime-DEFAULT border-lime-DEFAULT/30 bg-lime-dim',
  C: 'text-violet-DEFAULT border-violet-DEFAULT/30 bg-violet-dim',
  D: 'text-amber-DEFAULT border-amber-DEFAULT/30 bg-amber-dim',
  E: 'text-text-secondary border-border bg-surface',
}

// ─── Genre Options ─────────────────────────────────────────

export const GENRES = [
  'פופ',
  'רוק',
  'מזרחית',
  'ים-תיכונית',
  'ג\'אז',
  'אלקטרוני',
  'היפ-הופ / ראפ',
  'R&B / סול',
  'קלאסי',
  'פולק / אקוסטי',
  'מוזיקת עולם',
  'ילדים',
  'דתית / פיוט',
  'מטאל',
  'קאנטרי',
  'רגאיי',
  'אחר',
] as const

// ─── Expertise Tags ────────────────────────────────────────

export const EXPERTISE_TAGS = [
  'זמר/זמרת',
  'כותב/ת מילים',
  'מלחין/ית',
  'מפיק/ה מוזיקלי/ת',
  'גיטריסט/ית',
  'פסנתרן/ית',
  'תופף/ת',
  'בסיסט/ית',
  'כנר/ית',
  'נגן/ית קלידים',
  'אמן/ית ביטים',
  'מנגן/ית תווים',
  'ערכאי/ת',
  'מיקסר/ת',
  'מאסטרינג',
  'מלחין/ית לסרטים',
  'מנצח/ת',
  'מפיק/ה מנהלי/ת',
  'מחבר/ת שירים',
] as const

// ─── Looking For Tags ──────────────────────────────────────

export const LOOKING_FOR_TAGS = [
  'זמר/זמרת ראשי/ת',
  'זמר/ת בק-וקאל',
  'כותב/ת מילים',
  'מלחין/ית',
  'מפיק/ה',
  'גיטריסט/ית',
  'תופף/ת',
  'פסנתרן/ית',
  'בסיסט/ית',
  'כנר/ית',
  'חברים להרכב',
  'שותפי כתיבה',
  'מנהל/ת אמן',
  'ערכאי/ת',
  'מיקסר/ת',
  'ספונסר / השקעה',
] as const

// ─── File Upload Limits ────────────────────────────────────

export const FILE_LIMITS = {
  AUDIO_MAX_MB: 20,
  VIDEO_MAX_MB: 100,
  IMAGE_MAX_MB: 5,
  TEXT_MAX_MB: 2,
  AUDIO_MAX_BYTES: 20 * 1024 * 1024,
  VIDEO_MAX_BYTES: 100 * 1024 * 1024,
  IMAGE_MAX_BYTES: 5 * 1024 * 1024,
  TEXT_MAX_BYTES: 2 * 1024 * 1024,
}

export const ALLOWED_AUDIO_TYPES = [
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
  'audio/aac',
  'audio/flac',
  'audio/x-m4a',
]

export const ALLOWED_VIDEO_TYPES = [
  'video/mp4',
  'video/webm',
  'video/ogg',
  'video/quicktime',
]

export const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]

export const ALLOWED_TEXT_TYPES = [
  'text/plain',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]

// ─── Navigation Links ──────────────────────────────────────

export const NAV_LINKS = [
  { href: '/',           label: 'גלה שירים' },
  { href: '/map',        label: 'מפת יוצרים' },
  { href: '/deals',  label: 'מדריך חוזים' },
  { href: '/about',      label: 'אודות' },
]

export const AUTH_NAV_LINKS = [
  { href: '/dash',  label: 'אזור אישי' },
  { href: '/mine',   label: 'השירים שלי' },
  { href: '/favs',      label: 'שמורים' },
  { href: '/inbox',   label: 'הודעות' },
]
