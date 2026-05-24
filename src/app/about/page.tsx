import Link from 'next/link'
import { Music2, Users, Map, FileText, Heart } from 'lucide-react'

export default function AboutPage() {
  return (
    <div className="container mx-auto px-4 py-12 max-w-4xl">
      {/* Hero */}
      <div className="text-center mb-16">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-400/20 to-violet-500/20 border border-white/10 mb-6">
          <Music2 className="w-8 h-8 text-cyan-400" />
        </div>
        <h1 className="text-4xl font-bold text-white mb-4">
          <span className="text-gradient-cyan">Gather Songs</span>
        </h1>
        <p className="text-xl text-white/60 max-w-2xl mx-auto leading-relaxed">
          פלטפורמה ייחודית ליוצרי מוזיקה ישראלים — מקום אחד לשתף שירים, למצוא שותפים יצירתיים, ולבנות קריירה מוזיקלית.
        </p>
      </div>

      {/* Mission */}
      <div className="glass rounded-2xl p-8 mb-8 text-center">
        <h2 className="text-2xl font-bold text-white mb-4">המשימה שלנו</h2>
        <p className="text-white/60 leading-relaxed max-w-2xl mx-auto">
          אנחנו מאמינים שמוזיקה ישראלית מגיעה לרמות גבוהות יותר כשיוצרים עובדים יחד.
          Gather Songs נוצרה כדי לחבר בין מוזיקאים, מלחינים, מגיבורים, ומפיקים — ולהפוך שיתוף פעולה לנגיש, הוגן, ופשוט.
        </p>
      </div>

      {/* Features */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
        {[
          { icon: Music2, title: 'שיתוף שירים', desc: 'העלה שירים בכל שלב — מרעיון ראשוני ועד הפקה מלאה', color: 'text-cyan-400' },
          { icon: Users, title: 'קהילת יוצרים', desc: 'מצא אמנים עם כישרונות משלימים ובנה שותפויות יצירתיות', color: 'text-violet-400' },
          { icon: Map, title: 'מפת יוצרים', desc: 'גלה יוצרים מהאזור שלך ויצור קשר', color: 'text-lime-400' },
          { icon: FileText, title: 'מדריך חוזים', desc: 'הבן את זכויותיך לפני שאתה חותם על שיתוף פעולה', color: 'text-amber-400' },
        ].map((f) => (
          <div key={f.title} className="glass rounded-2xl p-6">
            <f.icon className={`w-6 h-6 ${f.color} mb-3`} />
            <h3 className="font-semibold text-white mb-2">{f.title}</h3>
            <p className="text-white/50 text-sm">{f.desc}</p>
          </div>
        ))}
      </div>

      {/* CTA */}
      <div className="text-center">
        <p className="text-white/50 mb-6 flex items-center justify-center gap-2">
          <Heart className="w-4 h-4 text-red-400" />
          נוצר עם אהבה לסצנת המוזיקה הישראלית
        </p>
        <Link href="/songs" className="btn-cyan">
          גלה שירים עכשיו
        </Link>
      </div>
    </div>
  )
}
