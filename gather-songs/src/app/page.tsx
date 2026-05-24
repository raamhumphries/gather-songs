import { Suspense } from 'react'
import Link from 'next/link'
import { Upload, Map, Search, TrendingUp, Users, Music2, ArrowLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { SongCard } from '@/components/songs/SongCard'
import { AuthModalTrigger } from '@/components/auth/AuthModalTrigger'
import type { SongWithProfile } from '@/types/database'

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
  const [songs, stats] = await Promise.all([getRecentSongs(), getStats()])

  return (
    <div className="min-h-screen">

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
            פלטפורמת יוצרי המוזיקה הישראלית
          </div>

          {/* Main heading */}
          <h1 className="text-5xl md:text-7xl font-black leading-tight mb-6" style={{ letterSpacing: '-0.02em' }}>
            <span className="text-gradient-hero">שירים.</span>
            <br />
            <span style={{ color: 'var(--text-primary)' }}>יוצרים. </span>
            <span className="text-gradient-violet">שיתופים.</span>
          </h1>

          <p className="text-xl md:text-2xl mb-10 max-w-2xl mx-auto leading-relaxed"
            style={{ color: 'var(--text-secondary)' }}>
            העלו שירים, מצאו שותפים ליצירה, שתפו פעולה עם המוכשרים ביותר בישראל.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16">
            <Link href="/songs/new" className="btn-cyan text-base px-8 py-4 rounded-xl">
              <Upload className="w-5 h-5" />
              העלה את השיר שלך
            </Link>
            <Link href="/map" className="btn-ghost text-base px-8 py-4 rounded-xl">
              <Map className="w-5 h-5" />
              מצא שותפים
            </Link>
          </div>

          {/* Stats */}
          <div className="flex items-center justify-center gap-8 md:gap-16">
            <div className="text-center">
              <div className="text-3xl font-black text-gradient-cyan">{stats.songs.toLocaleString('he-IL')}</div>
              <div className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>שירים בפלטפורמה</div>
            </div>
            <div className="w-px h-10" style={{ background: 'var(--border)' }} />
            <div className="text-center">
              <div className="text-3xl font-black text-gradient-violet">{stats.creators.toLocaleString('he-IL')}</div>
              <div className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>יוצרים רשומים</div>
            </div>
            <div className="w-px h-10" style={{ background: 'var(--border)' }} />
            <div className="text-center">
              <div className="text-3xl font-black" style={{ color: 'var(--lime)' }}>∞</div>
              <div className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>אפשרויות שיתוף</div>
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
              title: 'העלה כל פורמט',
              desc: 'שיר מלא, מנגינה בלבד, מילים בלבד — הכל נשמר עם חותמת זמן ובעלות ברורה.',
              color: 'var(--cyan)',
              bg: 'var(--cyan-dim)',
              border: 'rgba(0,229,255,0.2)',
            },
            {
              icon: Users,
              title: 'מצא שותפים',
              desc: 'מפת היוצרים מאפשרת לך לגלות זמרים, מפיקים וכותבי שירים בכל רחבי הארץ.',
              color: 'var(--violet)',
              bg: 'var(--violet-dim)',
              border: 'rgba(168,85,247,0.2)',
            },
            {
              icon: TrendingUp,
              title: 'חוזים ברורים',
              desc: '5 סוגי חוזים המוגדרים מראש — הגן על היצירה שלך ועל ההסכמות עם שותפים.',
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
                <h3 className="font-bold text-lg mb-2" style={{ color: 'var(--text-primary)' }}>{f.title}</h3>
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
              <p className="section-label mb-2">גלה</p>
              <h2 className="text-3xl font-black" style={{ color: 'var(--text-primary)' }}>
                שירים חדשים
              </h2>
            </div>
            <Link
              href="/songs"
              className="flex items-center gap-2 btn-ghost text-sm px-4 py-2 rounded-xl"
            >
              כל השירים
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </div>

          {/* Song grid */}
          {songs.length === 0 ? (
            <div className="glass text-center py-20 px-8">
              <Music2 className="w-16 h-16 mx-auto mb-4 opacity-20" style={{ color: 'var(--cyan)' }} />
              <h3 className="text-xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
                אין עדיין שירים
              </h3>
              <p className="mb-6" style={{ color: 'var(--text-secondary)' }}>
                היה הראשון להעלות שיר לפלטפורמה!
              </p>
              <Link href="/songs/new" className="btn-cyan inline-flex">
                <Upload className="w-4 h-4" />
                העלה שיר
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
              מוכן ליצור?
            </h2>
            <p className="text-lg mb-8 relative z-10" style={{ color: 'var(--text-secondary)' }}>
              הצטרף לאלפי יוצרים שבונים את הסאונד הישראלי של העתיד
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 relative z-10">
              <Suspense fallback={<div className="btn-cyan text-base px-8 py-4 rounded-xl opacity-50">הצטרף חינם עכשיו</div>}>
                <AuthModalTrigger mode="register" className="btn-cyan text-base px-8 py-4 rounded-xl">
                  <Users className="w-5 h-5" />
                  הצטרף חינם עכשיו
                </AuthModalTrigger>
              </Suspense>
              <Link href="/songs" className="btn-ghost text-base px-8 py-4 rounded-xl">
                <Search className="w-5 h-5" />
                גלה שירים
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Auth modal trigger component - handles ?auth= query params */}
      <Suspense fallback={null}>
        <AuthModalTrigger />
      </Suspense>
    </div>
  )
}
