import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Upload, Map, Search, TrendingUp, Users, Music2 } from 'lucide-react'
import { createClient } from '@/lib/sb/server'
import { SongCard } from '@/c/sng/SongCard'
import { AuthModalTrigger } from '@/c/auth/AuthModalTrigger'
import { DirectionalIcon } from '@/c/ui/DirectionalIcon'
import { getServerT } from '@/i18n/serverT'
import {
  buildWebsiteSchema,
  buildLanguageAlternates,
  localePath,
} from '@/lib/seo'
import { JsonLd } from '@/c/seo/JsonLd'
import type { SongWithProfile } from '@/t/database'

// Per-route browser title — v0.11.59.
//
// Subtle Next.js quirk: `title.template` set in `app/layout.tsx` is
// applied only to CHILD SEGMENTS, not to the page in the same segment
// as the layout. `app/page.tsx` and `app/layout.tsx` share the root
// segment, so the home page would render `<title>ראשי</title>` without
// the brand suffix if we used the plain template form. Using
// `title.absolute` forces the final string verbatim and skips the
// (non-applied) template.
//
// v0.11.69 — SEO Foundation Phase 1: description + canonical + OG/Twitter.
// We deliberately DON'T use `buildPageMetadata` here because the root
// page has special title handling (`title.absolute`). Every other
// per-page metadata field still mirrors the helper's output shape so
// that crawlers see the SAME set of meta tags on / as on any other
// route — siteName, locale, alternateLocale, og:image fallback, and
// twitter card type. The duplication here is intentional and load-
// bearing: see the SEO helper's docstring for why openGraph/twitter
// are NOT deep-merged across layouts.
//
// v0.11.72 — hreflang alternates. canonical now points at the
// locale-specific URL (/ for he, /en for en); `alternates.languages`
// declares both versions for hreflang annotations.
export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getServerT()
  const brand = t('meta.brand_suffix')
  const pageTitle = t('meta.home.title')
  const description = t('meta.home.description')
  const socialTitle = `${pageTitle} | ${brand}`
  const ogLocale = locale === 'en' ? 'en_US' : 'he_IL'
  const ogAlternateLocale = locale === 'en' ? 'he_IL' : 'en_US'
  const canonicalUrl = localePath('/', locale)
  return {
    title: { absolute: socialTitle },
    description,
    alternates: {
      canonical: canonicalUrl,
      languages: buildLanguageAlternates('/'),
    },
    openGraph: {
      title: socialTitle,
      description,
      url: canonicalUrl,
      type: 'website',
      siteName: brand,
      locale: ogLocale,
      alternateLocale: ogAlternateLocale,
      images: [
        {
          url: '/og-default.png',
          width: 1200,
          height: 630,
          alt: brand,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: socialTitle,
      description,
      images: ['/og-default.png'],
    },
  }
}

async function getRecentSongs(): Promise<SongWithProfile[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from('songs')
    .select(`
      *,
      profiles:owner_id (id, username, display_name, avatar_url),
      song_tags (id, tag),
      song_files (id, file_type, is_primary)
    `)
    .eq('is_public', true)
    .order('created_at', { ascending: false })
    .limit(12)

  return (data as unknown as SongWithProfile[]) || []
}

async function getStats() {
  const supabase = await createClient()
  const [songs, profiles] = await Promise.all([
    supabase.from('songs').select('id', { count: 'exact', head: true }).eq('is_public', true),
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
  ])
  return {
    songs: songs.count ?? 0,
    creators: profiles.count ?? 0,
  }
}

export default async function HomePage() {
  // v0.11.56 — all visible strings routed through the i18n dictionary.
  // The `home.hero_title_*` keys stay split into 3 spans so the gradient
  // styling can target each fragment separately; same shape as the
  // pre-i18n version, just with localized text.
  const [{ t, locale }, songs, stats] = await Promise.all([
    getServerT(),
    getRecentSongs(),
    getStats(),
  ])

  // Locale-aware number formatting. The dictionary contains static text;
  // numeric formatting is locale-driven via Intl, not via the CSV.
  const numberLocale = locale === 'he' ? 'he-IL' : 'en-US'

  // ── JSON-LD WebSite + Organization schema (v0.11.71, SEO Phase 3) ──
  //
  // Combined @graph payload for the home page. `brand` and `tagline`
  // come from the existing dictionary keys (`meta.brand_suffix` is the
  // brand name; `common.app_tagline` is the platform's one-liner used
  // elsewhere in the UI). Constructed once and rendered at the top of
  // the JSX — placement inside <body> is fine; crawlers parse JSON-LD
  // wherever it lands.
  const websiteSchema = buildWebsiteSchema(
    t('meta.brand_suffix'),
    t('common.app_tagline'),
    locale,
  )

  return (
    <div className="min-h-screen">

      {/* JSON-LD WebSite + Organization — emitted on the home page. */}
      <JsonLd data={websiteSchema} />

      {/* ── HERO SECTION ─────────────────────────────────── */}
      <section className="relative pt-20 pb-24 px-4 overflow-hidden">
        {/* Large ambient glows */}
        <div className="absolute top-0 right-1/4 w-96 h-96 rounded-full blur-3xl pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgba(0,229,255,0.08), transparent 70%)' }} />
        <div className="absolute top-20 left-1/4 w-96 h-96 rounded-full blur-3xl pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgba(168,85,247,0.07), transparent 70%)' }} />

        <div className="max-w-5xl mx-auto text-center relative z-10">

          {/* Pill label */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium mb-8"
            style={{ background: 'var(--cyan-dim)', border: '1px solid rgba(0,229,255,0.2)', color: 'var(--cyan)' }}>
            <div className="w-1.5 h-1.5 rounded-full bg-current animate-pulse-glow" />
            {t('home.hero_pill')}
          </div>

          {/* Main heading
              v0.11.58 — added a `sm:text-6xl` step. The original
              `text-5xl md:text-7xl` (48px at <768px, 72px at ≥768px)
              works for the Hebrew title (`שירים. יוצרים. שיתופים.`)
              because each Hebrew word is short. The English title
              `Songs. Creators. Collaborations.` has the 15-character
              "Collaborations." which at text-5xl renders ~360px wide
              and overflows the viewport on phones narrower than
              375px. The new sm-breakpoint (text-6xl = 60px at
              640–767px) plus `break-words` on the spans gives the
              browser a wrapping point even when nothing else helps.
              `hyphens-auto` is added with `lang="en"` aware fallback
              so English can hyphenate if the browser supports it. */}
          <h1 className="text-5xl sm:text-6xl md:text-7xl font-black leading-tight mb-6 break-words" style={{ letterSpacing: '-0.02em', hyphens: 'auto' }}>
            <span className="text-gradient-hero">{t('home.hero_title_a')}</span>
            <br />
            <span style={{ color: 'var(--text-primary)' }}>{t('home.hero_title_b')}</span>
            <span className="text-gradient-violet">{t('home.hero_title_c')}</span>
          </h1>

          <p className="text-xl md:text-2xl mb-10 max-w-2xl mx-auto leading-relaxed"
            style={{ color: 'var(--text-secondary)' }}>
            {t('home.hero_subtitle')}
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16">
            <Link href={localePath('/songs/new', locale)} className="btn-cyan text-base px-8 py-4 rounded-xl">
              <Upload className="w-5 h-5" />
              {t('home.cta_upload')}
            </Link>
            <Link href={localePath('/map', locale)} className="btn-ghost text-base px-8 py-4 rounded-xl">
              <Map className="w-5 h-5" />
              {t('home.cta_find_partners')}
            </Link>
          </div>

          {/* Stats */}
          <div className="flex items-center justify-center gap-8 md:gap-16">
            <div className="text-center">
              <div className="text-3xl font-black text-gradient-cyan">{stats.songs.toLocaleString(numberLocale)}</div>
              <div className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>{t('home.stat_songs')}</div>
            </div>
            <div className="w-px h-10" style={{ background: 'var(--border)' }} />
            <div className="text-center">
              <div className="text-3xl font-black text-gradient-violet">{stats.creators.toLocaleString(numberLocale)}</div>
              <div className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>{t('home.stat_creators')}</div>
            </div>
            <div className="w-px h-10" style={{ background: 'var(--border)' }} />
            <div className="text-center">
              <div className="text-3xl font-black" style={{ color: 'var(--lime)' }}>∞</div>
              <div className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>{t('home.stat_options')}</div>
            </div>
          </div>
        </div>
      </section>

      {/* ── FEATURE CARDS ────────────────────────────────── */}
      <section className="px-4 pb-20">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              icon: Music2,
              title: t('home.feature_upload_title'),
              desc: t('home.feature_upload_desc'),
              color: 'var(--cyan)',
              bg: 'var(--cyan-dim)',
              border: 'rgba(0,229,255,0.2)',
            },
            {
              icon: Users,
              title: t('home.feature_partners_title'),
              desc: t('home.feature_partners_desc'),
              color: 'var(--violet)',
              bg: 'var(--violet-dim)',
              border: 'rgba(168,85,247,0.2)',
            },
            {
              icon: TrendingUp,
              title: t('home.feature_contracts_title'),
              desc: t('home.feature_contracts_desc'),
              color: 'var(--lime)',
              bg: 'var(--lime-dim)',
              border: 'rgba(170,255,0,0.2)',
            },
          ].map((f, i) => (
            <div
              key={i}
              className="glass p-6 flex flex-col gap-4 hover:border-white/[0.14] transition-all duration-200"
              style={{ animationDelay: `${i * 0.1}s` }}
            >
              <div className="w-12 h-12 rounded-xl flex items-center justify-center"
                style={{ background: f.bg, border: `1px solid ${f.border}` }}>
                <f.icon className="w-6 h-6" style={{ color: f.color }} />
              </div>
              <div>
                {/* v0.11.67 — h3 → h2. The home page outline before this
                    release jumped h1 (hero) → h3 (feature cards) → h2
                    (Latest Songs) → h3 (SongCards) → h2 (CTA), skipping
                    a level above the feature cards. The fix is structural,
                    not visual — each feature card is an autonomous
                    top-level page area with its own icon + title +
                    description, sibling to "Latest Songs" and the CTA
                    section that also sit at h2. Tailwind utilities below
                    set the rendered font-size, so the visual design is
                    byte-identical. */}
                <h2 className="font-bold text-lg mb-2" style={{ color: 'var(--text-primary)' }}>{f.title}</h2>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{f.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── LATEST SONGS FEED ────────────────────────────── */}
      <section className="px-4 pb-24">
        <div className="max-w-7xl mx-auto">

          {/* Section header */}
          <div className="flex items-center justify-between mb-8">
            <div>
              <p className="section-label mb-2">{t('home.section_eyebrow')}</p>
              <h2 className="text-3xl font-black" style={{ color: 'var(--text-primary)' }}>
                {t('home.section_title_latest')}
              </h2>
            </div>
            <Link
              href={localePath('/songs', locale)}
              className="flex items-center gap-2 btn-ghost text-sm px-4 py-2 rounded-xl"
            >
              {t('home.see_all_songs')}
              {/* v0.11.57 — `ArrowLeft` (hardcoded) → `DirectionalIcon`
                  with `intent="forward"`. "See all" is a FORWARD action.
                  In RTL (Hebrew), forward reads to the LEFT, so the arrow
                  points left — unchanged from the previous behaviour. In
                  LTR (English), forward reads to the RIGHT, so the icon
                  now correctly points right. */}
              <DirectionalIcon intent="forward" className="w-4 h-4" />
            </Link>
          </div>

          {/* Song grid */}
          {songs.length === 0 ? (
            <div className="glass text-center py-20 px-8">
              <Music2 className="w-16 h-16 mx-auto mb-4 opacity-20" style={{ color: 'var(--cyan)' }} />
              <h3 className="text-xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
                {t('home.empty_no_songs')}
              </h3>
              <p className="mb-6" style={{ color: 'var(--text-secondary)' }}>
                {t('home.empty_first_upload')}
              </p>
              <Link href={localePath('/songs/new', locale)} className="btn-cyan inline-flex">
                <Upload className="w-4 h-4" />
                {t('nav.upload_song')}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {songs.map((song, i) => (
                <div key={song.id} className="animate-fade-in-up" style={{ animationDelay: `${i * 0.05}s` }}>
                  <SongCard song={song} />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── CTA SECTION ──────────────────────────────────── */}
      <section className="px-4 pb-24">
        <div className="max-w-4xl mx-auto">
          <div
            className="rounded-3xl p-10 md:p-16 text-center relative overflow-hidden"
            style={{
              background: 'linear-gradient(135deg, rgba(0,229,255,0.08) 0%, rgba(168,85,247,0.08) 50%, rgba(170,255,0,0.05) 100%)',
              border: '1px solid rgba(0,229,255,0.15)',
            }}
          >
            {/* Decorative glow */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-80 h-40 rounded-full blur-3xl pointer-events-none"
              style={{ background: 'radial-gradient(circle, rgba(0,229,255,0.12), transparent)' }} />

            <h2 className="text-4xl md:text-5xl font-black mb-4 relative z-10" style={{ color: 'var(--text-primary)' }}>
              {t('home.cta_section_title')}
            </h2>
            <p className="text-lg mb-8 relative z-10" style={{ color: 'var(--text-secondary)' }}>
              {t('home.cta_section_subtitle')}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 relative z-10">
              <Suspense fallback={<div className="btn-cyan text-base px-8 py-4 rounded-xl opacity-50">{t('home.cta_join')}</div>}>
                <AuthModalTrigger mode="register" className="btn-cyan text-base px-8 py-4 rounded-xl">
                  <Users className="w-5 h-5" />
                  {t('home.cta_join')}
                </AuthModalTrigger>
              </Suspense>
              <Link href={localePath('/songs', locale)} className="btn-ghost text-base px-8 py-4 rounded-xl">
                <Search className="w-5 h-5" />
                {t('home.cta_discover')}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Note: the global ?auth=…&reason=… listener is mounted in
          src/app/layout.tsx — no per-page trigger needed here. */}
    </div>
  )
}
