import type { Metadata } from 'next'
import { Suspense } from 'react'
import './globals.css'
import { Navbar } from '@/c/lay/Navbar'
import { Footer } from '@/c/lay/Footer'
import { AuthModalTrigger } from '@/c/auth/AuthModalTrigger'
import { createClient } from '@/lib/sb/server'

export const metadata: Metadata = {
  title: 'Gather Songs — פלטפורמת יוצרי המוזיקה הישראלית',
  description: 'העלו שירים, מצאו שותפי יצירה, שתפו פעולה ובנו את הקריירה המוזיקלית שלכם.',
  keywords: 'מוזיקה ישראלית, יוצרים, שירים, שיתוף פעולה, זמרים, מפיקים, כותבי שירים',
  openGraph: {
    title: 'Gather Songs',
    description: 'פלטפורמת יוצרי המוזיקה הישראלית',
    url: 'https://gather-songs.com',
    siteName: 'Gather Songs',
    locale: 'he_IL',
    type: 'website',
  },
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  let profile = null
  let unreadMessageCount = 0
  let unreadNotificationCount = 0
  if (user) {
    // Fan-out: pull the profile + both unread counts in parallel. The two
    // counts feed the navbar badges; they refresh on every navigation
    // because the root layout is server-rendered per request.
    const [profileRes, msgCountRes, notifCountRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url')
        .eq('id', user.id)
        .single(),
      supabase
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .eq('recipient_id', user.id)
        .eq('is_read', false),
      supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('is_read', false),
    ])
    profile = profileRes.data
    unreadMessageCount = msgCountRes.count ?? 0
    unreadNotificationCount = notifCountRes.count ?? 0
  }

  return (
    <html lang="he" dir="rtl" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Heebo:wght@300;400;500;600;700;800;900&display=swap"
          rel="stylesheet"
        />
        <link
          rel="stylesheet"
          href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
          integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY="
          crossOrigin=""
        />
        {/* leaflet.markercluster — only the core stylesheet is needed.
            We skip MarkerCluster.Default.css because the map provides its own
            iconCreateFunction with bespoke glassmorphic styling. */}
        <link
          rel="stylesheet"
          href="https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.css"
        />
      </head>
      <body className="bg-background text-text-primary font-sans antialiased">
        {/* Skip-to-content link — WCAG 2.4.1 Bypass Blocks. Hidden by
            default; revealed when keyboard-focused so users who hit Tab
            on page load can jump past the (long) header straight into
            the main region. Mirrors the global focus-visible ring. */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only z-[100] top-3 right-3 rounded-lg font-semibold text-sm"
          style={{
            background: 'var(--cyan)',
            color: '#03161A',
            boxShadow: '0 8px 24px rgba(0,229,255,0.45)',
          }}
        >
          דלג לתוכן המרכזי
        </a>

        {/* Background grid pattern */}
        <div
          className="fixed inset-0 pointer-events-none z-0"
          style={{
            backgroundImage: `
              linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px),
              linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)
            `,
            backgroundSize: '40px 40px',
          }}
        />
        {/* Hero ambient glow */}
        <div
          className="fixed top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] pointer-events-none z-0"
          style={{
            background: 'radial-gradient(ellipse 80% 100% at 50% 0%, rgba(0, 229, 255, 0.07), transparent)',
          }}
        />

        <div className="relative z-10 min-h-screen flex flex-col">
          <Navbar
            user={user}
            profile={profile}
            unreadMessageCount={unreadMessageCount}
            unreadNotificationCount={unreadNotificationCount}
          />
          <main id="main-content" tabIndex={-1} className="flex-1">
            {children}
          </main>
          <Footer />
        </div>

        {/* Global auth modal trigger — listens for `?auth=login|register` and
            optional `&reason=…` on any route, so a redirect like
            `/?auth=login&reason=contact` opens the modal with the right
            informational banner no matter which page rendered it. */}
        {!user && (
          <Suspense fallback={null}>
            <AuthModalTrigger />
          </Suspense>
        )}
      </body>
    </html>
  )
}
