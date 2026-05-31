import type {
  SongType,
  ReadinessType,
  ContractType,
  ChecklistStatus,
} from '@/t/database'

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
// 0.11.43 — expanded with finishing/promotion roles. The list now
// covers the full creator-to-released-product pipeline. Order
// follows the typical chronological flow: creation → recording →
// post-production → visuals → marketing → distribution → management.

export const EXPERTISE_TAGS = [
  // Creation
  'זמר/זמרת',
  'זמר/ת בק-וקאל',
  'כותב/ת מילים',
  'מלחין/ית',
  'מחבר/ת שירים',
  'מלחין/ית לסרטים',
  // Performance
  'גיטריסט/ית',
  'פסנתרן/ית',
  'תופף/ת',
  'בסיסט/ית',
  'כנר/ית',
  'נגן/ית קלידים',
  'אמן/ית ביטים',
  'מנגן/ית תווים',
  'נגן/ית ססיון',           // NEW (0.11.43)
  'מנצח/ת',
  // Production / post-production
  'מפיק/ה מוזיקלי/ת',
  'ערכאי/ת',
  'מיקסר/ת',
  'מאסטרינג',
  'מהנדס/ת אולפן',          // NEW (0.11.43)
  'ווקאל קואצ\'',          // NEW (0.11.43)
  // Visuals / video
  'עורך/ת וידאו',           // NEW (0.11.43)
  'במאי/ת קליפ',            // NEW (0.11.43)
  'מצלם/ת קליפ',            // NEW (0.11.43)
  'אנימטור/ית',             // NEW (0.11.43)
  'מעצב/ת גרפי/ת',          // NEW (0.11.43)
  'מעצב/ת קאבר',            // NEW (0.11.43)
  'צלם/ת סטילס',            // NEW (0.11.43)
  // Marketing / promotion
  'שיווק דיגיטלי',          // NEW (0.11.43)
  'מנהל/ת קמפיין',          // NEW (0.11.43)
  'יחסי ציבור',             // NEW (0.11.43)
  'מנהל/ת רשתות חברתיות',   // NEW (0.11.43)
  'כותב/ת תוכן שיווקי',     // NEW (0.11.43)
  'מעצב/ת מותג אמן',        // NEW (0.11.43)
  // Sales / distribution / business
  'מנהל/ת מכירות ורישוי',   // NEW (0.11.43)
  'מפיץ/ה דיגיטלי/ת',       // NEW (0.11.43)
  'מפיק/ה מנהלי/ת',
  'מנהל/ת אמן',             // NEW (0.11.43) — was "מנהל/ת אמן" in looking_for only
  'בוקר/ת הופעות',          // NEW (0.11.43)
  'יועץ/ת זכויות יוצרים',   // NEW (0.11.43)
  // DJ / remix
  'DJ',                     // NEW (0.11.43)
  'רמיקסר/ת',               // NEW (0.11.43)
]

// ─── Looking For Tags ──────────────────────────────────────
// 0.11.43 — same expansion as EXPERTISE_TAGS but phrased from the
// "I'm looking for someone who can …" perspective. Order parallels
// EXPERTISE_TAGS.

export const LOOKING_FOR_TAGS = [
  // Creation
  'זמר/זמרת ראשי/ת',
  'זמר/ת בק-וקאל',
  'כותב/ת מילים',
  'מלחין/ית',
  'שותפי כתיבה',
  // Performance
  'גיטריסט/ית',
  'תופף/ת',
  'פסנתרן/ית',
  'בסיסט/ית',
  'כנר/ית',
  'נגן/ית ססיון',           // NEW (0.11.43)
  'חברים להרכב',
  // Production / post-production
  'מפיק/ה',
  'ערכאי/ת',
  'מיקסר/ת',
  'מאסטרינג',               // NEW (0.11.43) — was only in EXPERTISE
  'מהנדס/ת אולפן',          // NEW (0.11.43)
  'ווקאל קואצ\'',          // NEW (0.11.43)
  // Visuals / video
  'עורך/ת וידאו',           // NEW (0.11.43)
  'במאי/ת קליפ',            // NEW (0.11.43)
  'מצלם/ת קליפ',            // NEW (0.11.43)
  'אנימטור/ית',             // NEW (0.11.43)
  'מעצב/ת גרפי/ת',          // NEW (0.11.43)
  'מעצב/ת קאבר',            // NEW (0.11.43)
  'צלם/ת סטילס',            // NEW (0.11.43)
  // Marketing / promotion
  'שיווק דיגיטלי',          // NEW (0.11.43)
  'מנהל/ת קמפיין',          // NEW (0.11.43)
  'יחסי ציבור',             // NEW (0.11.43)
  'מנהל/ת רשתות חברתיות',   // NEW (0.11.43)
  'כותב/ת תוכן שיווקי',     // NEW (0.11.43)
  // Sales / distribution / business
  'מנהל/ת מכירות ורישוי',   // NEW (0.11.43)
  'מפיץ/ה דיגיטלי/ת',       // NEW (0.11.43)
  'מנהל/ת אמן',
  'בוקר/ת הופעות',          // NEW (0.11.43)
  'יועץ/ת זכויות יוצרים',   // NEW (0.11.43)
  'ספונסר / השקעה',
  // DJ / remix
  'DJ',                     // NEW (0.11.43)
  'רמיקסר/ת',               // NEW (0.11.43)
]

// ─── Checklist Status Labels & Colors (Hebrew) (0.11.43) ────
// Used by `SongProductionChecklist.tsx` to render each row's
// status pill. The owner clicks the pill to cycle through the
// three states; readers see a static colored badge.

export const CHECKLIST_STATUS_LABELS: Record<ChecklistStatus, string> = {
  pending:     'ממתין',
  in_progress: 'בעבודה',
  done:        'הושלם',
}

export const CHECKLIST_STATUS_COLORS: Record<ChecklistStatus, string> = {
  pending:     'text-text-muted border-text-muted/30 bg-text-muted/10',
  in_progress: 'text-amber-DEFAULT border-amber-DEFAULT/30 bg-amber-dim',
  done:        'text-lime-DEFAULT border-lime-DEFAULT/30 bg-lime-dim',
}

// Click-to-cycle order for the status pill. pending → in_progress
// → done → pending. The "done" state must be reachable in two clicks
// from "pending" so adding a checklist row + immediately marking it
// done isn't tedious.
export const CHECKLIST_STATUS_NEXT: Record<ChecklistStatus, ChecklistStatus> = {
  pending:     'in_progress',
  in_progress: 'done',
  done:        'pending',
}

// ─── Checklist Role Suggestions (0.11.43) ──────────────────
// Grouped role suggestions for the checklist's "role" input.
// Rendered as a `<datalist>` so the owner can EITHER pick a
// suggestion OR type a custom role. Grouping is kept in the
// constant for future UI redesign (e.g. a categorized dropdown),
// but the current `<datalist>` flattens into one suggestion pool.
//
// The categories mirror the EXPERTISE_TAGS ordering but are more
// granular — a checklist task is more specific than a profile tag
// ("מאסטרינג סופי לסינגל" vs the profile tag "מאסטרינג").

export const CHECKLIST_ROLE_GROUPS: ReadonlyArray<{
  label: string
  roles: ReadonlyArray<string>
}> = [
  {
    label: 'יצירה וכתיבה',
    roles: [
      'כותב/ת מילים',
      'מלחין/ית',
      'מחבר/ת שירים',
      'שותפ/ה לכתיבה',
    ],
  },
  {
    label: 'ביצוע וקול',
    roles: [
      'זמר/זמרת ראשי/ת',
      'זמר/ת בק-וקאל',
      'ווקאל קואצ\'',
      'מנצח/ת',
    ],
  },
  {
    label: 'נגינה והקלטה',
    roles: [
      'נגן/ית ססיון',
      'גיטריסט/ית',
      'פסנתרן/ית',
      'תופף/ת',
      'בסיסט/ית',
      'כנר/ית',
      'מהנדס/ת אולפן',
    ],
  },
  {
    label: 'הפקה ועריכה',
    roles: [
      'מפיק/ה מוזיקלי/ת',
      'מפיק/ה מנהלי/ת',
      'ערכאי/ת',
      'מיקסר/ת',
      'מאסטרינג',
      'אמן/ית ביטים',
      'רמיקסר/ת',
    ],
  },
  {
    label: 'וידאו ועיצוב',
    roles: [
      'עורך/ת וידאו',
      'במאי/ת קליפ',
      'מצלם/ת קליפ',
      'אנימטור/ית',
      'מעצב/ת גרפי/ת',
      'מעצב/ת קאבר',
      'מעצב/ת מותג אמן',
      'צלם/ת סטילס',
    ],
  },
  {
    label: 'שיווק ויחסי ציבור',
    roles: [
      'שיווק דיגיטלי',
      'מנהל/ת קמפיין',
      'יחסי ציבור',
      'מנהל/ת רשתות חברתיות',
      'כותב/ת תוכן שיווקי',
    ],
  },
  {
    label: 'מכירות, הפצה וניהול',
    roles: [
      'מנהל/ת מכירות ורישוי',
      'מפיץ/ה דיגיטלי/ת',
      'מנהל/ת אמן',
      'בוקר/ת הופעות',
      'יועץ/ת זכויות יוצרים',
    ],
  },
]

// Flat list of all unique role suggestions (used to populate the
// `<datalist>` options without duplicating logic in the component).
export const CHECKLIST_ROLE_SUGGESTIONS: ReadonlyArray<string> =
  Array.from(
    new Set(CHECKLIST_ROLE_GROUPS.flatMap((g) => g.roles))
  )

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

// ─── Listening Mode Sources (0.11.46) ──────────────────────
// Listening Mode on /songs builds a randomised play queue from
// one of four pools. The pool is then narrowed by the optional
// genre + readiness micro-filters and shuffled.
//
//   current     — songs currently shown by the page's URL filters
//                 (server-loaded prop). Available to guests.
//   saves       — songs the signed-in user has saved (song_saves).
//   creators    — songs by creators the user has saved at least
//                 one song from (owner_id ∈ owners-of-my-saves).
//   recommended — songs matching the genres OR creators of the
//                 user's saves, excluding songs already saved.
//
// `current` is the only guest-allowed source. The other three are
// gated by an inline GuestPrompt — same pattern as save/rate.
//
// 0.11.49 — Media-driver pattern: the queue now also accepts
// YouTube / Spotify / Suno-only songs. Each song resolves to one
// of three drivers (native audio, YouTube IFrame API, Spotify
// IFrame API) via `src/lib/media/resolveSource.ts`. Source
// priority: uploaded file > Suno CDN > YouTube > Spotify.
// Songs with no playable source (e.g. lyrics-only with no media)
// are filtered out of the queue.

// ──────────────────────────────────────────────────────────────
// Listening Mode constants (0.11.46 → revised 0.11.49)
//
// In 0.11.46 the player only handled songs with a primary
// `audio/*` file attached (`hasPlayableAudio`). That restriction
// was lifted in 0.11.49 with the introduction of the media-driver
// pattern (see `src/lib/media/`): the queue now also accepts
// songs uploaded as YouTube / Spotify / Suno URLs, driven by
// each provider's IFrame API (or by Suno's CDN MP3 via the native
// `<audio>` element). Source labels, the Spotify 30-second
// notice, and the auto-advance error toast all live below.
// ──────────────────────────────────────────────────────────────

export type ListeningSource = 'current' | 'saves' | 'creators' | 'recommended'

export const LISTENING_SOURCE_LABELS: Record<ListeningSource, string> = {
  current:     'תוצאות הסינון הנוכחי',
  saves:       'השירים השמורים שלי',
  creators:    'מיוצרים שאהבתי',
  recommended: 'מומלץ עבורי',
}

export const LISTENING_SOURCE_SHORT_LABELS: Record<ListeningSource, string> = {
  current:     'הסינון הנוכחי',
  saves:       'שמורים',
  creators:    'יוצרים שאהבתי',
  recommended: 'מומלץ',
}

export const LISTENING_SOURCE_DESCRIPTIONS: Record<ListeningSource, string> = {
  current:     'שירים מתוך הרשימה שמופיעה כרגע בדף הגילוי, לפי הסינון שבחרת.',
  saves:       'שירים ששמרת באמצעות הלב שעל כרטיס השיר.',
  creators:    'שירים פומביים מאת יוצרים ששמרת לפחות שיר אחד שלהם.',
  recommended: 'שירים שמתאימים לטעם שלך: באותם ז\'אנרים או מאותם יוצרים כמו השירים ששמרת — בלי הכפלות של שירים ששמרת כבר.',
}

// 0.11.49 — copy revised since the queue no longer requires an
// uploaded audio file; YouTube/Spotify/Suno-only songs are now
// playable. The empty messages talk about "songs with a playable
// source" rather than "songs with an audio file attached".
export const LISTENING_SOURCE_EMPTY_MESSAGES: Record<ListeningSource, string> = {
  current:
    'אין שירים בעלי מקור השמעה (קובץ אודיו / Suno / YouTube / Spotify) בתוצאות הסינון. נסה/י לבטל סינון או לבחור מקור אחר.',
  saves:
    'עדיין לא שמרת שירים. לחץ/י על הלב שעל כרטיס שיר כדי לבנות את רשימת השמורים שלך — ואז הם יופיעו כאן.',
  creators:
    'עדיין לא שמרת שירים מאף יוצר. שמירת שיר מסמנת את היוצר שלו ומאפשרת לגלות עוד שירים שלו במצב האזנה.',
  recommended:
    'צריך לפחות שיר אחד שמור כדי לחשב המלצות. שמור/י כמה שירים שאהבת ונחזור עם שירים דומים.',
}

// Reason shown inside the player when a guest hovers a personal-source chip.
export const LISTENING_GUEST_BLOCK_TEXT =
  'מקור אישי זמין רק למשתמשים רשומים. ההרשמה חינמית ומסירה את החסימה מיד.'

// ──────────────────────────────────────────────────────────────
// Media-driver labels (0.11.49)
// ──────────────────────────────────────────────────────────────

export type MediaSourceLabel = 'MP3' | 'Suno' | 'YouTube' | 'Spotify'

export const MEDIA_SOURCE_LABEL_HEBREW: Record<MediaSourceLabel, string> = {
  MP3:     'קובץ אודיו',
  Suno:    'Suno',
  YouTube: 'YouTube',
  Spotify: 'Spotify',
}

// Tooltip on the source badge. Explains briefly what the symbol
// means. Stays one line, no Hebrew/English mixing surprises.
export const MEDIA_SOURCE_TOOLTIPS: Record<MediaSourceLabel, string> = {
  MP3:     'מתנגן מקובץ אודיו שהועלה למערכת.',
  Suno:    'מתנגן ישירות מ-Suno (CDN פומבי של Suno).',
  YouTube: 'מתנגן דרך נגן YouTube המוטמע. ניתן להציג את הסרטון בלחיצה על "וידאו".',
  Spotify: 'מתנגן דרך Spotify. למשתמש לא־Premium יתנגנו רק 30 שניות (מגבלה של Spotify).',
}

// Persistent warning shown when the active track is a Spotify
// source. Honest about the third-party limitation we cannot bypass.
export const SPOTIFY_PREVIEW_NOTICE =
  'Spotify מנגן 30 שניות בלבד עבור מבקרים אנונימיים או חשבונות שאינם Premium. המעבר לשיר הבא יקרה אוטומטית בסיום ההשמעה.'

// Brief toast shown when a third-party source (YouTube/Spotify) is
// unavailable (removed, region-locked, marked non-embeddable). The
// queue auto-advances on top of this toast — see useMediaController.
export const MEDIA_UNAVAILABLE_TOAST = (sourceLabel: MediaSourceLabel) =>
  `${sourceLabel}: השיר לא זמין כעת. עוברים לשיר הבא.`
