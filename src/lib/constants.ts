import type {
  SongType,
  ReadinessType,
  ContractType,
  ChecklistStatus,
} from '@/t/database'
import { localePath } from '@/lib/seo'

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
//
// v0.11.110 (K-0, §0.11.110-A) — names that say what happens to the song,
// no letters. The letters stay only in the database (`songs.contract_type`).
// Before, the cards / upload form and the /deals guide gave the same letter
// two different meanings (e.g. A = "lead creator" here, "credit sharing"
// there); the names below follow the guide's meanings.
// Design: docs/design/contract-builder.md §2.

export const CONTRACT_LABELS: Record<ContractType, string> = {
  A: 'שותפות שווה',
  B: 'שותפות לפי אחוזים',
  C: 'רישיון שימוש',
  D: 'העברת זכויות',
  E: 'יצירה חופשית',
}

// The names are short already; kept as a separate map for the song cards.
export const CONTRACT_SHORT_LABELS: Record<ContractType, string> = { ...CONTRACT_LABELS }

/** One sentence: what the type means for the song. */
export const CONTRACT_DESCRIPTIONS: Record<ContractType, string> = {
  A: 'השיר של שנינו, חצי־חצי, וקרדיט לכולם.',
  B: 'השיר של שנינו, אבל החלוקה לא שווה — לפי מה שכל אחד תרם.',
  C: 'השיר נשאר שלי; מותר לך להשתמש בו בתנאים מוגדרים.',
  D: 'השיר עובר אליך לגמרי (בדרך כלל תמורת תשלום).',
  E: 'יוצרים יחד בלי מטרה מסחרית; כל אחד חופשי עם הגרסה שלו.',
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
  'מתופף/ת',
  'בסיסט/ית',
  'כנר/ית',
  'נגן/ית קלידים',
  'אמן/ית ביטים',
  'מנגן/ת מתווים',
  'נגן/ית ססיון',           // NEW (0.11.43)
  'מנצח/ת',
  // Production / post-production
  'מפיק/ה מוזיקלי/ת',
  'מעבד/ת',
  'מיקסר/ת',
  'מאסטרינג',
  'מהנדס/ת אולפן',          // NEW (0.11.43)
  'ווקאל קואצ\'',          // NEW (0.11.43)
  // Visuals / video
  'עורך/ת וידאו',           // NEW (0.11.43)
  'במאי/ת קליפ',            // NEW (0.11.43)
  'צלם/ת קליפ',            // NEW (0.11.43)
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
  'סוכן/ת הופעות',          // NEW (0.11.43)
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
  'מתופף/ת',
  'פסנתרן/ית',
  'בסיסט/ית',
  'כנר/ית',
  'נגן/ית ססיון',           // NEW (0.11.43)
  'חברים להרכב',
  // Production / post-production
  'מפיק/ה',
  'מעבד/ת',
  'מיקסר/ת',
  'מאסטרינג',               // NEW (0.11.43) — was only in EXPERTISE
  'מהנדס/ת אולפן',          // NEW (0.11.43)
  'ווקאל קואצ\'',          // NEW (0.11.43)
  // Visuals / video
  'עורך/ת וידאו',           // NEW (0.11.43)
  'במאי/ת קליפ',            // NEW (0.11.43)
  'צלם/ת קליפ',            // NEW (0.11.43)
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
  'סוכן/ת הופעות',          // NEW (0.11.43)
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
      'שותף/ה לכתיבה',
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
      'מתופף/ת',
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
      'מעבד/ת',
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
      'צלם/ת קליפ',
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
      'סוכן/ת הופעות',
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
  creators:    'שירים מיוצרים שאהבתי',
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
  recommended: 'שירים שמתאימים לטעם שלך: באותם ז\'אנרים או מאותם יוצרים כמו השירים ששמרת — בלי כפילויות של שירים ששמרת כבר.',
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

// ============================================================
// v0.11.58 — English translations for the Hebrew-canonical
// constants above.
//
// Why this layout:
// ----------------
// All the labels and array values above stay in Hebrew because
// they're the canonical form persisted on database rows (a
// song's `genre` column literally stores 'פופ', a profile's
// `expertise_tags` row stores 'מפיק/ה מוזיקלי/ת', etc.). We
// deliberately do NOT migrate the DB — translating storage
// would require a backfill across every existing song / profile
// row plus a forward-compat plan for user-typed custom values
// that aren't in the controlled vocabulary.
//
// Instead, this section adds a parallel English MAPPING:
//
//   • For enum-keyed records (SONG_TYPE_LABELS, READINESS_LABELS,
//     CONTRACT_LABELS, CHECKLIST_STATUS_LABELS, LISTENING_*),
//     we add a sibling `*_EN` map with the same enum keys and
//     English values.
//
//   • For free-text Hebrew arrays (GENRES, EXPERTISE_TAGS,
//     LOOKING_FOR_TAGS, CHECKLIST_ROLE_SUGGESTIONS), we add a
//     Hebrew→English `Record<string, string>` that maps each
//     Hebrew literal to its English equivalent.
//
// Display-side, components call a `localize*()` helper:
//
//   const { locale } = useTranslation()
//   <option>{localizeGenre(song.genre, locale)}</option>
//
// The helper returns the Hebrew value untouched when `locale`
// is 'he'; for 'en' it looks up the Hebrew→English map and
// falls back to the Hebrew if the value isn't in the map
// (e.g. a user-typed custom tag from before the controlled
// list was introduced — these stay readable, just untranslated).
//
// New translations added here MUST also have their Hebrew
// canonical form preserved upstream so existing rows continue
// to render. If a new term is added to the Hebrew controlled
// vocabulary, ADD its English translation here in the same
// patch — leaving an entry empty would visibly print the
// Hebrew on the English UI (which is the fallback, by design).
// ============================================================

import type { LocaleCode } from '@/i18n/config'

// ─── Lyrics language picker (0.11.63) ────────────────────
//
// Backs the "lyrics language" select on Upload / Edit forms and
// the `lang={…}` attribute on the `<pre>` inside SongLyrics.
//
// Values are BCP-47 language tags — the same shape browsers and
// assistive technology already understand for the HTML `lang`
// attribute. Keep tags ≤16 characters (matches the DB CHECK).
//
// Order: Hebrew first (most likely value for an Israeli platform),
// then a small curated set of languages common in Israeli music
// (English, Arabic), then languages we've seen creators paste.
// Adding a new language is a one-line edit here; no migration
// because the column accepts any valid-length string.

export type LyricsLangCode =
  | 'he'   // Hebrew
  | 'en'   // English
  | 'ar'   // Arabic
  | 'ru'   // Russian
  | 'es'   // Spanish
  | 'fr'   // French
  | 'yi'   // Yiddish
  | 'la'   // Latin (liturgical / classical)
  | 'mul'  // Multilingual / mixed (BCP-47 collection code)

/** Ordered list rendered in the form select. The empty-value slot
 *  (NULL in the DB) is rendered as a separate "(לא צוין)" option
 *  in the form itself; this list holds the actual choices. */
export const LYRICS_LANG_OPTIONS: LyricsLangCode[] = [
  'he', 'en', 'ar', 'ru', 'es', 'fr', 'yi', 'la', 'mul',
]

/** Hebrew display labels for the lyrics-language picker. */
export const LYRICS_LANG_LABELS: Record<LyricsLangCode, string> = {
  he:  'עברית',
  en:  'אנגלית',
  ar:  'ערבית',
  ru:  'רוסית',
  es:  'ספרדית',
  fr:  'צרפתית',
  yi:  'יידיש',
  la:  'לטינית',
  mul: 'רב-לשוני',
}

/** English display labels for the lyrics-language picker. */
export const LYRICS_LANG_LABELS_EN: Record<LyricsLangCode, string> = {
  he:  'Hebrew',
  en:  'English',
  ar:  'Arabic',
  ru:  'Russian',
  es:  'Spanish',
  fr:  'French',
  yi:  'Yiddish',
  la:  'Latin',
  mul: 'Multilingual',
}

/** Returns the localized display label for a lyrics-language code.
 *  Falls back to the raw code if the value isn't one of our known
 *  options (forward-compatible with legacy data — a future column
 *  value like 'pt' will display as 'pt' until we add a label). */
export function localizeLyricsLang(
  value: string | null | undefined,
  locale: LocaleCode,
): string {
  if (!value) return ''
  const map = locale === 'he' ? LYRICS_LANG_LABELS : LYRICS_LANG_LABELS_EN
  if (value in map) return map[value as LyricsLangCode]
  return value
}

// ─── Enum-keyed English label maps ────────────────────────

export const SONG_TYPE_LABELS_EN: Record<SongType, string> = {
  complete_song: 'Full song',
  lyrics_only:   'Lyrics only',
  melody_only:   'Melody only',
}

export const READINESS_LABELS_EN: Record<ReadinessType, string> = {
  draft:       'Draft',
  in_progress: 'In progress',
  demo:        'Demo',
  ready:       'Ready',
}

export const CONTRACT_LABELS_EN: Record<ContractType, string> = {
  A: 'Equal partnership',
  B: 'Split partnership',
  C: 'Usage license',
  D: 'Rights transfer',
  E: 'Free collaboration',
}

export const CONTRACT_SHORT_LABELS_EN: Record<ContractType, string> = { ...CONTRACT_LABELS_EN }

export const CONTRACT_DESCRIPTIONS_EN: Record<ContractType, string> = {
  A: 'The song is ours, half and half, with credit for everyone.',
  B: "The song is ours, but the split isn't equal — it follows what each of us put in.",
  C: 'The song stays mine; you may use it on agreed terms.',
  D: 'The song passes to you completely (usually for a payment).',
  E: "We create together with no commercial aim; each of us is free with our own version.",
}

export const CHECKLIST_STATUS_LABELS_EN: Record<ChecklistStatus, string> = {
  pending:     'Pending',
  in_progress: 'In progress',
  done:        'Done',
}

export const LISTENING_SOURCE_LABELS_EN: Record<ListeningSource, string> = {
  current:     'Current filter results',
  saves:       'My saved songs',
  creators:    'From creators I follow',
  recommended: 'Recommended for me',
}

export const LISTENING_SOURCE_SHORT_LABELS_EN: Record<ListeningSource, string> = {
  current:     'Current filter',
  saves:       'Saved',
  creators:    'Followed creators',
  recommended: 'Recommended',
}

export const LISTENING_SOURCE_DESCRIPTIONS_EN: Record<ListeningSource, string> = {
  current:     'Songs from the list currently shown on the discovery page, per your filter selection.',
  saves:       'Songs you saved using the heart on each song card.',
  creators:    'Public songs by creators you have saved at least one song from.',
  recommended: "Songs that match your taste — same genres or same creators as songs you've saved — without re-suggesting songs you already saved.",
}

export const LISTENING_SOURCE_EMPTY_MESSAGES_EN: Record<ListeningSource, string> = {
  current:
    'No songs with a playable source (audio file / Suno / YouTube / Spotify) in the filtered results. Try removing filters or picking another source.',
  saves:
    "You haven't saved any songs yet. Tap the heart on a song card to build your saved list — they'll appear here.",
  creators:
    "You haven't saved any songs from creators yet. Saving a song marks its creator and unlocks more of their work in listening mode.",
  recommended:
    "We need at least one saved song to compute recommendations. Save some songs you like and we'll come back with similar ones.",
}

export const LISTENING_GUEST_BLOCK_TEXT_EN =
  'Personal sources are for registered users only. Registration is free and lifts the restriction instantly.'

// ─── Media source labels (the symbols themselves are universal) ───

export const MEDIA_SOURCE_LABEL_DISPLAY: Record<MediaSourceLabel, string> = {
  // MP3 is the only one that has a localizable Hebrew form ("קובץ אודיו" /
  // "Audio file"); the other three are product names and stay as-is.
  MP3:     'Audio file',
  Suno:    'Suno',
  YouTube: 'YouTube',
  Spotify: 'Spotify',
}

export const MEDIA_SOURCE_TOOLTIPS_EN: Record<MediaSourceLabel, string> = {
  MP3:     'Plays from an audio file uploaded to the platform.',
  Suno:    'Plays directly from Suno (Suno public CDN).',
  YouTube: 'Plays through the embedded YouTube player. Click "Video" to reveal the video.',
  Spotify: 'Plays through Spotify. Non-Premium users hear a 30-second preview (a Spotify policy).',
}

export const SPOTIFY_PREVIEW_NOTICE_EN =
  'Spotify plays only 30 seconds for anonymous visitors and non-Premium accounts. The queue auto-advances when the preview ends.'

export const MEDIA_UNAVAILABLE_TOAST_EN = (sourceLabel: MediaSourceLabel) =>
  `${sourceLabel}: this song isn't available right now. Skipping to the next one.`

// ─── Hebrew → English mappings for free-text arrays ──────

// GENRES (17 values, 1:1 mapping)
export const GENRE_HE_TO_EN: Record<string, string> = {
  'פופ':           'Pop',
  'רוק':           'Rock',
  'מזרחית':        'Mizrahi',
  'ים-תיכונית':    'Mediterranean',
  "ג'אז":          'Jazz',
  'אלקטרוני':      'Electronic',
  'היפ-הופ / ראפ': 'Hip-hop / Rap',
  'R&B / סול':     'R&B / Soul',
  'קלאסי':         'Classical',
  'פולק / אקוסטי': 'Folk / Acoustic',
  'מוזיקת עולם':   'World music',
  'ילדים':         'Children',
  'דתית / פיוט':   'Religious / Piyut',
  'מטאל':          'Metal',
  'קאנטרי':        'Country',
  'רגאיי':         'Reggae',
  'אחר':           'Other',
}

// EXPERTISE_TAGS + LOOKING_FOR_TAGS share most values — one combined map.
// Order preserved from the v0.11.43 chronological-flow ordering.
export const ROLE_HE_TO_EN: Record<string, string> = {
  // Creation
  'זמר/זמרת':         'Singer',
  'זמר/זמרת ראשי/ת':  'Lead vocalist',
  'זמר/ת בק-וקאל':    'Backing vocalist',
  'כותב/ת מילים':      'Lyricist',
  'מלחין/ית':         'Composer',
  'מחבר/ת שירים':     'Songwriter',
  'מלחין/ית לסרטים':  'Film composer',
  'שותפי כתיבה':      'Writing partners',
  'שותף/ה לכתיבה':    'Writing partner',
  // Performance
  'גיטריסט/ית':       'Guitarist',
  'פסנתרן/ית':        'Pianist',
  'מתופף/ת':           'Drummer',
  'בסיסט/ית':         'Bassist',
  'כנר/ית':           'Violinist',
  'נגן/ית קלידים':    'Keyboardist',
  'אמן/ית ביטים':     'Beatmaker',
  'מנגן/ת מתווים':    'Sheet-music player',
  'נגן/ית ססיון':     'Session player',
  'מנצח/ת':           'Conductor',
  'חברים להרכב':      'Band members',
  // Production / post-production
  'מפיק/ה':           'Producer',
  'מפיק/ה מוזיקלי/ת': 'Music producer',
  'מפיק/ה מנהלי/ת':   'Executive producer',
  'מעבד/ת':          'Arranger',
  'מיקסר/ת':          'Mixing engineer',
  'מאסטרינג':         'Mastering',
  'מהנדס/ת אולפן':    'Studio engineer',
  "ווקאל קואצ'":     'Vocal coach',
  // Visuals / video
  'עורך/ת וידאו':     'Video editor',
  'במאי/ת קליפ':      'Music-video director',
  'צלם/ת קליפ':      'Music-video cinematographer',
  'אנימטור/ית':       'Animator',
  'מעצב/ת גרפי/ת':    'Graphic designer',
  'מעצב/ת קאבר':      'Cover designer',
  'צלם/ת סטילס':      'Stills photographer',
  // Marketing / promotion
  'שיווק דיגיטלי':         'Digital marketing',
  'מנהל/ת קמפיין':         'Campaign manager',
  'יחסי ציבור':            'Public relations',
  'מנהל/ת רשתות חברתיות':   'Social media manager',
  'כותב/ת תוכן שיווקי':    'Marketing copywriter',
  'מעצב/ת מותג אמן':       'Artist brand designer',
  // Sales / distribution / business
  'מנהל/ת מכירות ורישוי':  'Licensing & sales manager',
  'מפיץ/ה דיגיטלי/ת':      'Digital distributor',
  'מנהל/ת אמן':            'Artist manager',
  'סוכן/ת הופעות':         'Booking agent',
  'יועץ/ת זכויות יוצרים':  'Copyright advisor',
  'ספונסר / השקעה':        'Sponsor / investor',
  // DJ / remix
  'DJ':                    'DJ',
  'רמיקסר/ת':              'Remixer',
}

// Checklist role-group section labels (the headers above the
// flattened datalist). Pure UI; not stored on rows.
export const CHECKLIST_ROLE_GROUP_LABELS_EN: Record<string, string> = {
  'יצירה וכתיבה':          'Creation & writing',
  'ביצוע וקול':            'Performance & vocals',
  'נגינה והקלטה':          'Performance & recording',
  'הפקה ועריכה':           'Production & post',
  'וידאו ועיצוב':          'Video & design',
  'שיווק ויחסי ציבור':     'Marketing & PR',
  'מכירות, הפצה וניהול':   'Sales, distribution & management',
}

// ─── Locale-aware helpers ─────────────────────────────────
//
// All helpers take the Hebrew canonical value (the value stored
// on the row, or the enum key) plus the active locale code, and
// return the appropriate display string. They never throw —
// unknown values fall back to the Hebrew, so old/custom data
// stays readable on the English UI while waiting to be added
// to the translation map.

/** Generic helper for arrays of Hebrew strings (GENRES, EXPERTISE_TAGS,
 *  LOOKING_FOR_TAGS, CHECKLIST_ROLE_SUGGESTIONS). Accepts a translation
 *  map keyed by the Hebrew string. */
// ─── Legacy role / expertise spellings (v0.11.94) ──────────
//
// The Hebrew copy review fixed six role names that weren't real Hebrew
// (e.g. "ערכאי/ת" → "מעבד/ת", "תופף/ת" → "מתופף/ת"). These strings are
// also stored as data — profile expertise / looking-for tags, checklist
// and credit roles — so rows saved before v0.11.94 may still hold the old
// spelling until the optional cleanup m022 runs (OT-9). Everything that
// reads a tag maps it through canonicalTag(), and a filter by tag matches
// every spelling via tagVariants().
export const LEGACY_TAG_ALIASES: Readonly<Record<string, string>> = {
  'ערכאי/ת': 'מעבד/ת',
  'תופף/ת': 'מתופף/ת',
  'שותפ/ה לכתיבה': 'שותף/ה לכתיבה',
  'מצלם/ת קליפ': 'צלם/ת קליפ',
  'בוקר/ת הופעות': 'סוכן/ת הופעות',
  'מנגן/ית תווים': 'מנגן/ת מתווים',
}

/** The current spelling of a role / tag (old spellings → new). */
export function canonicalTag(tag: string): string {
  return LEGACY_TAG_ALIASES[tag] ?? tag
}

/** Canonical tags, de-duplicated, order kept. */
export function canonicalTags(tags: string[]): string[] {
  return [...new Set(tags.map(canonicalTag))]
}

/** Every stored spelling of a tag — for `.in('tag', …)` filters. */
export function tagVariants(tag: string): string[] {
  const current = canonicalTag(tag)
  return [current, ...Object.keys(LEGACY_TAG_ALIASES).filter((old) => LEGACY_TAG_ALIASES[old] === current)]
}

function localizeFromMap(
  value: string,
  map: Record<string, string>,
  locale: LocaleCode
): string {
  if (locale === 'he') return value
  return map[value] ?? value
}

export function localizeGenre(value: string, locale: LocaleCode): string {
  return localizeFromMap(value, GENRE_HE_TO_EN, locale)
}

export function localizeRole(value: string, locale: LocaleCode): string {
  return localizeFromMap(canonicalTag(value), ROLE_HE_TO_EN, locale)
}

export function localizeChecklistRoleGroup(label: string, locale: LocaleCode): string {
  return localizeFromMap(label, CHECKLIST_ROLE_GROUP_LABELS_EN, locale)
}

export function localizeSongType(value: SongType, locale: LocaleCode): string {
  return locale === 'he' ? SONG_TYPE_LABELS[value] : SONG_TYPE_LABELS_EN[value]
}

export function localizeReadiness(value: ReadinessType, locale: LocaleCode): string {
  return locale === 'he' ? READINESS_LABELS[value] : READINESS_LABELS_EN[value]
}

export function localizeContractLabel(value: ContractType, locale: LocaleCode): string {
  return locale === 'he' ? CONTRACT_LABELS[value] : CONTRACT_LABELS_EN[value]
}

export function localizeContractShortLabel(value: ContractType, locale: LocaleCode): string {
  return locale === 'he' ? CONTRACT_SHORT_LABELS[value] : CONTRACT_SHORT_LABELS_EN[value]
}

export function localizeContractDescription(value: ContractType, locale: LocaleCode): string {
  return locale === 'he' ? CONTRACT_DESCRIPTIONS[value] : CONTRACT_DESCRIPTIONS_EN[value]
}

export function localizeChecklistStatus(value: ChecklistStatus, locale: LocaleCode): string {
  return locale === 'he' ? CHECKLIST_STATUS_LABELS[value] : CHECKLIST_STATUS_LABELS_EN[value]
}

export function localizeListeningSourceLabel(value: ListeningSource, locale: LocaleCode): string {
  return locale === 'he' ? LISTENING_SOURCE_LABELS[value] : LISTENING_SOURCE_LABELS_EN[value]
}

export function localizeListeningSourceShortLabel(value: ListeningSource, locale: LocaleCode): string {
  return locale === 'he' ? LISTENING_SOURCE_SHORT_LABELS[value] : LISTENING_SOURCE_SHORT_LABELS_EN[value]
}

export function localizeListeningSourceDescription(value: ListeningSource, locale: LocaleCode): string {
  return locale === 'he' ? LISTENING_SOURCE_DESCRIPTIONS[value] : LISTENING_SOURCE_DESCRIPTIONS_EN[value]
}

export function localizeListeningSourceEmpty(value: ListeningSource, locale: LocaleCode): string {
  return locale === 'he' ? LISTENING_SOURCE_EMPTY_MESSAGES[value] : LISTENING_SOURCE_EMPTY_MESSAGES_EN[value]
}

export function localizeListeningGuestBlock(locale: LocaleCode): string {
  return locale === 'he' ? LISTENING_GUEST_BLOCK_TEXT : LISTENING_GUEST_BLOCK_TEXT_EN
}

export function localizeMediaSourceLabel(value: MediaSourceLabel, locale: LocaleCode): string {
  return locale === 'he' ? MEDIA_SOURCE_LABEL_HEBREW[value] : MEDIA_SOURCE_LABEL_DISPLAY[value]
}

export function localizeMediaSourceTooltip(value: MediaSourceLabel, locale: LocaleCode): string {
  return locale === 'he' ? MEDIA_SOURCE_TOOLTIPS[value] : MEDIA_SOURCE_TOOLTIPS_EN[value]
}

export function localizeSpotifyPreviewNotice(locale: LocaleCode): string {
  return locale === 'he' ? SPOTIFY_PREVIEW_NOTICE : SPOTIFY_PREVIEW_NOTICE_EN
}

export function localizeMediaUnavailableToast(sourceLabel: MediaSourceLabel, locale: LocaleCode): string {
  return locale === 'he'
    ? MEDIA_UNAVAILABLE_TOAST(sourceLabel)
    : MEDIA_UNAVAILABLE_TOAST_EN(sourceLabel)
}

// ─── Auth redirect reasons (v0.11.67, extended v0.11.68) ────
//
// Server components redirecting guests to /?auth=login should
// always append `&reason=<KEY>` so AuthModal can show a context-
// appropriate explanation instead of a generic "sign in" prompt.
// Per the project's Guest UX Rules: every action gated by auth
// must explain WHY it's blocked AND that signing up removes the
// block.
//
// Each reason key maps to a Hebrew + English message in the
// translations CSV: `auth.reason.<KEY>` (visible info banner)
// and `auth.reason.<KEY>.aria` (modal aria-label for SR users).
// Unknown reasons fall back to the generic auth dialog with no
// context — see AuthModalTrigger.mapAuthReason() and
// mapAuthReasonAria() for the lookup tables.
//
// **Forward-looking values stay in the type** — only some union
// members have current call sites. v0.11.67 added six (upload-song,
// edit-song, view-dashboard, view-mine, view-favorites, message-
// creator). v0.11.68 added one more (edit-profile — for
// `/pro/[username]/edit`, the last remaining server-side redirect
// that was still at the legacy `redirect('/?auth=login')` because
// no clean match existed in v0.11.67's eleven-reason union).
// v0.11.145 added one more (view-suggestions — for `/sugg`, the
// page behind the dashboard's "suggestions sent" card).
// Four reasons remain reserved for future server-action redirects:
// rate-song, suggest-edit, appear-on-map, add-review. (save-song
// was also reserved in v0.11.67 but stays that way — SongCard's
// client-side save redirect uses the existing `'save'` LEGACY
// single-word reason, per the convention that legacy reasons are
// for client-side callers and hyphenated reasons in this union are
// for server-component callers via `buildAuthRedirectUrl`.) They
// remain in the union so future server-action redirects (e.g. a
// guarded review POST rejecting guests with
// `redirect(buildAuthRedirectUrl('add-review', returnTo))`) can
// use the same machinery without re-extending the type. Per the
// "don't invent reasons" rule: keep them in the type, but don't
// add translations until a real call site exists.

export type AuthRedirectReason =
  | 'upload-song'      // /songs/new — only logged-in users can upload
  | 'edit-song'        // /songs/[id]/edit — only owners can edit
  | 'edit-profile'     // /pro/[username]/edit — only owners can edit (added v0.11.68)
  | 'save-song'        // saving to favorites (future server-action redirect; client uses legacy 'save')
  | 'rate-song'        // posting a rating (future server-action redirect)
  | 'suggest-edit'     // posting a suggestion (future server-action redirect)
  | 'message-creator'  // /inbox or message-send flows
  | 'view-dashboard'   // /dash redirect
  | 'view-favorites'   // /favs redirect
  | 'view-mine'        // /mine redirect
  | 'view-suggestions' // /sugg redirect (v0.11.145)
  | 'follow'           // the follow button, for a guest (v0.11.148, CRS-1)
  | 'view-following'   // /following redirect (v0.11.148)
  | 'appear-on-map'    // future map "register your location" flow
  | 'add-review'       // future creator review POST

/** All fifteen reasons in the AuthRedirectReason union, for callers
 *  that need to iterate (e.g. an admin diagnostics page or test
 *  fixture). Kept in sync manually with the union above. */
export const AUTH_REDIRECT_REASONS: readonly AuthRedirectReason[] = [
  'upload-song',
  'edit-song',
  'edit-profile',
  'save-song',
  'rate-song',
  'suggest-edit',
  'message-creator',
  'view-dashboard',
  'view-favorites',
  'view-mine',
  'view-suggestions',
  'follow',
  'view-following',
  'appear-on-map',
  'add-review',
] as const

/** Validates a string against the AuthRedirectReason union.
 *  Useful when reading the value back from URL search params
 *  (which arrive as `string | null`). */
export function isAuthRedirectReason(value: string | null | undefined): value is AuthRedirectReason {
  if (!value) return false
  return (AUTH_REDIRECT_REASONS as readonly string[]).includes(value)
}

/** Builds the query-string fragment for a guest redirect to the
 *  auth modal. `path` is the page the user was trying to reach —
 *  used as `returnTo` so the modal can navigate back after a
 *  successful login. MUST be an internal path beginning with `/`
 *  to avoid open-redirect attacks; the AuthModal validates this
 *  again before using it.
 *
 *  Returns the full redirect URL ready to pass to Next's
 *  `redirect(...)`, e.g. `/?auth=login&reason=upload-song&returnTo=%2Fsongs%2Fnew`.
 *
 *  v0.11.75 — optional `locale` parameter. When supplied, BOTH the
 *  outer URL (the `/?` host of the auth modal) AND the `returnTo`
 *  path are run through `localePath()` so an English user redirected
 *  from `/en/songs/new` lands on `/en/?auth=…&returnTo=/en/songs/new`
 *  rather than the Hebrew-default `/?auth=…&returnTo=/songs/new`.
 *  The post-sign-in navigation then preserves the English URL prefix
 *  end-to-end (modal opens at `/en`, modal closes by `router.push`ing
 *  to `/en/songs/new`).
 *
 *  Defence in depth — even with the locale prefix, the auth-callback
 *  route at `src/app/auth/callback/route.ts` strips and re-applies the
 *  locale prefix on `next`, so a double-prefixed value (e.g. from a
 *  stale bookmark) is normalised before redirect. See §0.11.72-A and
 *  the callback's `stripped` step.
 *
 *  Backwards-compat: when `locale` is omitted, the function behaves
 *  identically to its v0.11.67 shape — un-prefixed URLs, Hebrew default
 *  ride-along. Server components that haven't been updated to call
 *  `getServerT()` first still work, they just lose locale awareness
 *  on the redirect (the user lands on Hebrew until middleware reads
 *  the cookie). All seven v0.11.67/v0.11.68 server call sites are
 *  upgraded to pass `locale` in v0.11.75.
 */
export function buildAuthRedirectUrl(
  reason: AuthRedirectReason,
  path: string,
  locale?: LocaleCode,
): string {
  // Defensive: callers should already pass an internal path, but
  // we drop anything that doesn't start with `/` rather than risk
  // sending the user to an external host after login.
  const safeReturnTo = path.startsWith('/') ? path : '/'
  // v0.11.75 — apply locale to the returnTo so post-sign-in
  // navigation lands on the same-language URL.
  const localizedReturnTo = locale ? localePath(safeReturnTo, locale) : safeReturnTo
  const params = new URLSearchParams()
  params.set('auth', 'login')
  params.set('reason', reason)
  params.set('returnTo', localizedReturnTo)
  // v0.11.75 — the auth modal host itself is also locale-aware.
  // Without this the user on `/en/...` would be 302'd to `/?…` (root,
  // Hebrew) and the AuthModalTrigger would render the modal on top of
  // the Hebrew home page — losing the English chrome briefly mid-flow.
  const host = locale ? localePath('/', locale) : '/'
  return `${host}?${params.toString()}`
}
