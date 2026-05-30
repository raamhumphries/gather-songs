import Link from 'next/link'
import { Mail, MessageCircle, FileText, ArrowLeft, HelpCircle, Shield } from 'lucide-react'

/**
 * /contact — dedicated Contact page.
 *
 * Created in 0.11.38 to replace the Footer's "צרו קשר" link which was
 * incorrectly pointing to `/about`. Matches the design language of
 * `/about` and `/tos`: glass containers, gradient hero icon, RTL Hebrew.
 *
 * The page deliberately avoids a "send us a message" form for this
 * iteration — the project has no server-side email pipeline yet (no
 * Resend / Postmark / SES integration), and a form that drops messages
 * on the floor is worse than no form. Instead, we surface the same
 * `contact@gather-songs.com` address that's already referenced in the
 * Terms of Use page, and route users to the right destination for each
 * type of request (account/account-deletion → email, app issues →
 * Inbox / Map, legal/billing → email).
 */

const CONTACT_EMAIL = 'contact@gather-songs.com'

export default function ContactPage() {
  return (
    <div className="container mx-auto px-4 py-12 max-w-4xl">
      {/* Hero */}
      <div className="text-center mb-12">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-400/20 to-violet-500/20 border border-white/10 mb-6">
          <MessageCircle className="w-8 h-8 text-cyan-400" />
        </div>
        <h1 className="text-4xl font-bold text-white mb-4">
          <span className="text-gradient-cyan">צרו קשר</span>
        </h1>
        <p className="text-xl text-white/60 max-w-2xl mx-auto leading-relaxed">
          שמחים לשמוע מכם — שאלות, משוב, דיווח על תקלה, או בקשות מיוחדות.
          זה המקום הנכון לפנות אלינו.
        </p>
      </div>

      {/* Primary email card */}
      <div className="glass rounded-2xl p-8 mb-6 text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl mb-4"
          style={{ background: 'var(--cyan-dim)', border: '1px solid rgba(0,229,255,0.25)' }}>
          <Mail className="w-5 h-5" style={{ color: 'var(--cyan)' }} />
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">דואר אלקטרוני</h2>
        <p className="text-white/55 leading-relaxed max-w-xl mx-auto mb-5">
          הדרך הטובה ביותר להגיע אלינו — מענה בדרך כלל בתוך 1–3 ימי עסקים.
        </p>
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold transition-all"
          style={{
            background: 'linear-gradient(135deg, rgba(0,229,255,0.18), rgba(0,229,255,0.08))',
            border: '1px solid rgba(0,229,255,0.35)',
            color: 'var(--cyan)',
          }}
        >
          <Mail className="w-4 h-4" />
          {CONTACT_EMAIL}
        </a>
      </div>

      {/* What to write about — directs different request types to the right place */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        <div className="glass rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-3">
            <HelpCircle className="w-5 h-5 text-cyan-400" />
            <h3 className="font-semibold text-white">שאלות ותמיכה</h3>
          </div>
          <p className="text-white/55 text-sm leading-relaxed">
            לא בטוח/ה איך משהו עובד? נתקלת בשגיאה? כתוב/י לנו עם תיאור התקלה
            ושם המשתמש שלך — ננסה לעזור מהר ככל האפשר.
          </p>
        </div>
        <div className="glass rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-3">
            <Shield className="w-5 h-5 text-violet-400" />
            <h3 className="font-semibold text-white">חשבון ופרטיות</h3>
          </div>
          <p className="text-white/55 text-sm leading-relaxed">
            למחיקת חשבון, עדכון פרטים אישיים, שאלות זכויות יוצרים על תכנים שלך,
            או כל בקשה הקשורה לפרטיות — שלח/י מייל מהכתובת הרשומה לחשבון שלך.
          </p>
        </div>
        <div className="glass rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-3">
            <FileText className="w-5 h-5 text-amber-400" />
            <h3 className="font-semibold text-white">חוזים ועסקים</h3>
          </div>
          <p className="text-white/55 text-sm leading-relaxed">
            פניות עסקיות, שיתופי פעולה עם הפלטפורמה, או שאלות לגבי מודל החוזים
            המוצע באתר (חוזים A–E) — נשמח לדבר.
          </p>
        </div>
        <div className="glass rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-3">
            <MessageCircle className="w-5 h-5 text-lime-400" />
            <h3 className="font-semibold text-white">משוב והצעות</h3>
          </div>
          <p className="text-white/55 text-sm leading-relaxed">
            יש פיצ'ר שחסר? משהו שהיה יכול לעבוד טוב יותר? אנחנו בונים את
            Gather Songs יחד עם הקהילה — המשוב שלך משנה.
          </p>
        </div>
      </div>

      {/* Reminder that user-to-user contact is via the in-app inbox */}
      <div
        className="glass rounded-2xl p-6 mb-8"
        style={{ borderColor: 'rgba(168,85,247,0.18)' }}
      >
        <div className="flex items-start gap-4">
          <div className="flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: 'var(--violet-dim)', border: '1px solid rgba(168,85,247,0.25)' }}>
            <MessageCircle className="w-5 h-5" style={{ color: 'var(--violet)' }} />
          </div>
          <div>
            <h3 className="font-semibold text-white mb-1.5">מחפש/ת ליצור קשר עם יוצר/ת אחר/ת?</h3>
            <p className="text-white/55 text-sm leading-relaxed mb-3">
              צור קשר עם משתמשים אחרים בפלטפורמה זה לא דרך כתובת המייל הזאת —
              אלא דרך תיבת ההודעות בתוך האפליקציה. היכנס/י לפרופיל של היוצר/ת
              או למפת היוצרים, ולחצ/י על "שלח הודעה".
            </p>
            <Link
              href="/map"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-300 hover:text-violet-200 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              למפת היוצרים
            </Link>
          </div>
        </div>
      </div>

      {/* Back to home */}
      <div className="text-center">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-white/50 hover:text-white/80 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          חזרה לעמוד הבית
        </Link>
      </div>
    </div>
  )
}
