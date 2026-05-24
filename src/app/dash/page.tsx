import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Music2, Heart, MessageSquare, TrendingUp, Upload, Settings } from 'lucide-react'
import { createClient } from '@/lib/sb/server'

type ProfileData = {
  display_name: string | null
  username: string | null
}

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/?auth=login')

  const [{ count: songCount }, { count: saveCount }, { count: suggestionCount }] = await Promise.all([
    supabase.from('songs').select('*', { count: 'exact', head: true }).eq('owner_id', user.id),
    supabase.from('song_saves').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
    supabase.from('song_suggestions').select('*', { count: 'exact', head: true }).eq('author_id', user.id),
  ])

  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name, username')
    .eq('id', user.id)
    .single() as { data: ProfileData | null }

  const stats = [
    { label: 'השירים שלי', value: songCount ?? 0, icon: Music2, color: 'text-cyan-400', href: '/mine' },
    { label: 'שמורים', value: saveCount ?? 0, icon: Heart, color: 'text-red-400', href: '/favs' },
    { label: 'הצעות שנשלחו', value: suggestionCount ?? 0, icon: MessageSquare, color: 'text-violet-400', href: '/mine' },
  ]

  const quickLinks = [
    { label: 'העלה שיר חדש', href: '/songs/new', icon: Upload, desc: 'שתף את היצירה שלך' },
    { label: 'גלה שירים', href: '/songs', icon: TrendingUp, desc: 'מצא שיתופי פעולה' },
    { label: 'עריכת פרופיל', href: profile?.username ? `/pro/${profile.username}/edit` : '/dash', icon: Settings, desc: 'עדכן את הפרופיל שלך' },
  ]

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white">שלום, {profile?.display_name || profile?.username} 👋</h1>
        <p className="text-white/50 mt-1">הדשבורד האישי שלך</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="glass rounded-2xl p-5 hover:border-white/20 border border-white/5 transition-all group">
            <div className={`${s.color} mb-3`}><s.icon className="w-6 h-6" /></div>
            <div className="text-3xl font-bold text-white mb-1">{s.value}</div>
            <div className="text-sm text-white/50">{s.label}</div>
          </Link>
        ))}
      </div>

      {/* Quick actions */}
      <div className="glass rounded-2xl p-6">
        <h2 className="font-semibold text-white mb-4">פעולות מהירות</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {quickLinks.map((l) => (
            <Link key={l.label} href={l.href} className="flex items-center gap-3 p-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 hover:border-white/20 transition-all">
              <div className="w-9 h-9 rounded-lg bg-cyan-400/10 flex items-center justify-center">
                <l.icon className="w-4 h-4 text-cyan-400" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">{l.label}</p>
                <p className="text-xs text-white/40">{l.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
