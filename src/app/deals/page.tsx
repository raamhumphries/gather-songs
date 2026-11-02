import type { Metadata } from 'next'
import { FileText, CheckCircle, AlertCircle, Info } from 'lucide-react'
import { getServerT } from '@/i18n/serverT'
import { buildPageMetadata } from '@/lib/seo'
import { localizeContractLabel, localizeContractDescription } from '@/lib/constants'
import type { ContractType } from '@/t/database'
import { ContractBuilder, type BuilderPreset, type BuilderSong } from '@/c/deals/ContractBuilder'
import { createClient } from '@/lib/sb/server'
import { getAgreementParty, getSongAgreement } from '@/lib/songAgreement'
import { getChecklistTeam } from '@/lib/songPageData'

/**
 * /deals — Collaboration contracts guide.
 *
 * v0.11.56 — all five contract definitions (A–E) routed through the i18n
 * dictionary. Each contract has: label, summary, four bullet points, and an
 * optional warning row (only B and D have warnings; the helper renders the
 * warning row only when the t() lookup returns a non-empty translation).
 *
 * The icon emojis ("🤝", "🎛️", etc.) stay inline — they're language-neutral.
 *
 * v0.11.59 — `meta.deals.title` is shorter than the visible H1
 * ("מדריך חוזי שיתוף פעולה") so the browser tab stays readable when
 * truncated. Document title intentionally differs from the H1.
 *
 * v0.11.69 — SEO Foundation Phase 1: description + canonical + OG/Twitter.
 *
 * v0.11.110 (K-0, §0.11.110-A) — the names and one-line meanings come from
 * `src/lib/constants.ts` (the same names the song cards and the upload form
 * show), with no "contract A" letter badge. Each card has an anchor
 * (`#contract-a` … `#contract-e`) for the "what does it mean?" links.
 *
 * v0.11.111 (K-1) — the contract builder (`ContractBuilder`) under the five
 * types, with a "build your agreement" link at the top.
 */

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getServerT()
  return buildPageMetadata({
    title: t('meta.deals.title'),
    description: t('meta.deals.description'),
    brand: t('meta.brand_suffix'),
    canonical: '/deals',
    locale,
  })
}

interface PageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}

const TYPE_PARAM: Record<string, ContractType> = { a: 'A', b: 'B', c: 'C', d: 'D', e: 'E' }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * v0.11.115 — `?type=<a–e>&song=<id>` (the song page's "build an agreement
 * for this song") starts the builder on that type, with the song's title
 * in the background note. The title is read from the database, never
 * from the URL; a song the visitor can't see just gives no title.
 *
 * v0.11.120 (K-2) — when the visitor owns that song and m026 has run, the
 * builder can save the agreement on it (`song`), starting from the saved
 * one. `?song=` alone (the song page's "edit the agreement") is enough.
 */
async function builderContext(
  params: Record<string, string | string[] | undefined>,
): Promise<{ preset: BuilderPreset | null; song: BuilderSong | null }> {
  const type = typeof params.type === 'string' ? TYPE_PARAM[params.type.toLowerCase()] : undefined
  const songId = typeof params.song === 'string' && UUID.test(params.song) ? params.song : null
  if (!songId) return { preset: type ? { type, songTitle: null } : null, song: null }

  const supabase = await createClient()
  const [{ data }, { data: auth }] = await Promise.all([
    supabase.from('songs').select('title, owner_id, is_public').eq('id', songId).maybeSingle(),
    supabase.auth.getUser(),
  ])
  const row = data as { title: string; owner_id: string; is_public?: boolean } | null
  const songTitle = row?.title ?? null
  const preset = type ? { type, songTitle } : null
  if (!row || !auth?.user || auth.user.id !== row.owner_id) return { preset, song: null }

  const saved = await getSongAgreement(supabase, songId)
  if (!saved.supported) return { preset, song: null }
  // v0.11.121 (K-3) — the partner, and the song's team to pick one from.
  const [party, team] = await Promise.all([getAgreementParty(supabase, songId), getChecklistTeam(supabase, songId)])
  return {
    preset,
    song: {
      id: songId, ownerId: row.owner_id, title: row.title, saved: saved.agreement, savedAt: saved.updatedAt,
      isPublic: row.is_public !== false,
      partySupported: party.supported,
      partner: party.partner,
      team: team.filter((m) => m.username).map((m) => ({ id: m.key, name: m.name, username: m.username as string })),
    },
  }
}

export default async function ContractsPage({ searchParams }: PageProps = {}) {
  const { t, locale } = await getServerT()
  const { preset, song } = await builderContext((await searchParams) ?? {})

  // Helper — pull a warning if present, otherwise return null so the
  // warning row collapses. We treat missing-key fallbacks (which return
  // the raw key string) as "no warning" so empty rows never render.
  const warningOrNull = (key: string): string | null => {
    const v = t(key)
    return v && v !== key ? v : null
  }

  const contracts = [
    {
      id: 'A' as ContractType,
      color: 'from-cyan-500/20 to-cyan-500/5 border-cyan-500/30',
      badge: 'bg-cyan-400/20 text-cyan-300',
      icon: '🤝',
      summary: t('deals.a_summary'),
      points: [t('deals.a_p1'), t('deals.a_p2'), t('deals.a_p3'), t('deals.a_p4')],
      warning: warningOrNull('deals.a_warning'),
    },
    {
      id: 'B' as ContractType,
      color: 'from-violet-500/20 to-violet-500/5 border-violet-500/30',
      badge: 'bg-violet-400/20 text-violet-300',
      icon: '🎛️',
      summary: t('deals.b_summary'),
      points: [t('deals.b_p1'), t('deals.b_p2'), t('deals.b_p3'), t('deals.b_p4')],
      warning: warningOrNull('deals.b_warning'),
    },
    {
      id: 'C' as ContractType,
      color: 'from-amber-500/20 to-amber-500/5 border-amber-500/30',
      badge: 'bg-amber-400/20 text-amber-300',
      icon: '📜',
      summary: t('deals.c_summary'),
      points: [t('deals.c_p1'), t('deals.c_p2'), t('deals.c_p3'), t('deals.c_p4')],
      warning: warningOrNull('deals.c_warning'),
    },
    {
      id: 'D' as ContractType,
      color: 'from-red-500/20 to-red-500/5 border-red-500/30',
      badge: 'bg-red-400/20 text-red-300',
      icon: '🔄',
      summary: t('deals.d_summary'),
      points: [t('deals.d_p1'), t('deals.d_p2'), t('deals.d_p3'), t('deals.d_p4')],
      warning: warningOrNull('deals.d_warning'),
    },
    {
      id: 'E' as ContractType,
      color: 'from-lime-500/20 to-lime-500/5 border-lime-500/30',
      badge: 'bg-lime-400/20 text-lime-300',
      icon: '🎵',
      summary: t('deals.e_summary'),
      points: [t('deals.e_p1'), t('deals.e_p2'), t('deals.e_p3'), t('deals.e_p4')],
      warning: warningOrNull('deals.e_warning'),
    },
  ]

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <div className="mb-10 text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-violet-400/10 border border-violet-400/20 mb-4">
          <FileText className="w-7 h-7 text-violet-400" />
        </div>
        <h1 className="text-3xl font-bold text-white mb-3">{t('deals.title')}</h1>
        <p className="text-white/50 max-w-lg mx-auto">
          {t('deals.intro')}
        </p>
        {/* v0.11.111 (K-1) — jump to the builder below the five types. */}
        <a href="#builder" className="inline-block mt-4 btn-cyan text-sm">
          {t('builder.title')}
        </a>
      </div>

      {/* v0.11.125 (R-0) — the type is a declared intent, and its record
          helps keep things clear; it is not legal protection. */}
      <section id="intent" aria-labelledby="intent-title" className="scroll-mt-24 glass rounded-2xl p-4 mb-4 border border-cyan-400/20">
        <h2 id="intent-title" className="text-sm font-semibold text-white mb-1">{t('deals.intent_title')}</h2>
        <p className="text-sm text-white/65 leading-relaxed">{t('deals.intent_body')}</p>
      </section>

      {/* Disclaimer */}
      <div className="glass rounded-2xl p-4 mb-8 flex gap-3 border border-amber-500/20">
        <Info className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
        <p className="text-sm text-white/60">
          {t('deals.disclaimer')}
        </p>
      </div>

      <div className="space-y-6">
        {contracts.map((c) => (
          <section
            key={c.id}
            id={`contract-${c.id.toLowerCase()}`}
            aria-labelledby={`contract-${c.id.toLowerCase()}-title`}
            className={`scroll-mt-24 glass rounded-2xl p-6 border bg-gradient-to-br ${c.color}`}
          >
            <div className="flex items-start gap-4">
              <div className="text-3xl" aria-hidden="true">{c.icon}</div>
              <div className="flex-1">
                <h2 id={`contract-${c.id.toLowerCase()}-title`} className="text-lg font-bold text-white mb-1">
                  {localizeContractLabel(c.id, locale)}
                </h2>
                <p className={`inline-block px-2.5 py-1 rounded-lg text-sm font-medium mb-3 ${c.badge}`}>
                  {localizeContractDescription(c.id, locale)}
                </p>
                <p className="text-white/60 text-sm mb-4">{c.summary}</p>

                <div className="space-y-2 mb-4">
                  {c.points.map((p, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-white/55 flex-shrink-0" />
                      <span className="text-sm text-white/70">{p}</span>
                    </div>
                  ))}
                </div>

                {c.warning && (
                  <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/20 rounded-xl p-3">
                    <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-red-300">{c.warning}</p>
                  </div>
                )}
              </div>
            </div>
          </section>
        ))}
      </div>

      {/* v0.11.111 (K-1) — build your own agreement (browser draft). */}
      <div className="mt-12">
        <ContractBuilder preset={preset} song={song} />
      </div>
    </div>
  )
}
