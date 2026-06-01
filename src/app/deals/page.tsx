import { FileText, CheckCircle, AlertCircle, Info } from 'lucide-react'

const contracts = [
  {
    id: 'a',
    label: 'חוזה א׳ — שיתוף קרדיט',
    color: 'from-cyan-500/20 to-cyan-500/5 border-cyan-500/30',
    badge: 'bg-cyan-400/20 text-cyan-300',
    icon: '🤝',
    summary: 'הסכם שיתוף פשוט לפרויקטים בשלבים ראשוניים. כל שותף מקבל קרדיט מלא ונשמרת בעלות משותפת.',
    points: [
      'קרדיט ליוצר המקורי ולכל מי שתרם',
      'חלוקת תמלוגים שווה אם יש הכנסה עתידית',
      'מתאים לשירים בשלב רעיון ראשוני',
      'ניתן לשינוי בהסכמה הדדית',
    ],
    warning: null,
  },
  {
    id: 'b',
    label: 'חוזה ב׳ — עיבוד ושיתוף',
    color: 'from-violet-500/20 to-violet-500/5 border-violet-500/30',
    badge: 'bg-violet-400/20 text-violet-300',
    icon: '🎛️',
    summary: 'מתאים כאשר יוצר שני מוסיף עיבוד, מיקס, או פיצ׳ר. מגדיר בבירור את חלוקת הזכויות.',
    points: [
      'יוצר מקורי שומר 60-80% מהזכויות',
      'יוצר שני מקבל 20-40% בהתאם לתרומה',
      'מוגדר מה קורה אם השיר משויך לסגנון מסוים',
      'חתימה דיגיטלית מומלצת',
    ],
    warning: 'מומלץ לפרט את אחוזי החלוקה המדויקים לפני תחילת עבודה',
  },
  {
    id: 'c',
    label: 'חוזה ג׳ — רישוי ושימוש',
    color: 'from-amber-500/20 to-amber-500/5 border-amber-500/30',
    badge: 'bg-amber-400/20 text-amber-300',
    icon: '📜',
    summary: 'הרשאה לשימוש בשיר לצרכים מסוימים בלבד (פרסומות, סרטים, אירועים) ללא העברת בעלות.',
    points: [
      'הבעלות נשארת ביד היוצר',
      'מוגדר סוג השימוש, תקופה, ואזור גיאוגרפי',
      'דמי רישוי חד-פעמיים או שוטפים',
      'מתאים לסינכרוניזציות וברינגטונים',
    ],
    warning: null,
  },
  {
    id: 'd',
    label: 'חוזה ד׳ — העברת זכויות מלאה',
    color: 'from-red-500/20 to-red-500/5 border-red-500/30',
    badge: 'bg-red-400/20 text-red-300',
    icon: '🔄',
    summary: 'העברה מלאה של כל הזכויות ליוצר אחר. פעולה בלתי הפיכה — קרא בעיון לפני החתימה.',
    points: [
      'כל הזכויות עוברות לצד השני',
      'היוצר המקורי לא מקבל תמלוגים עתידיים',
      'בדרך כלל כרוך בתשלום חד-פעמי',
      'דרוש עורך דין לאישור',
    ],
    warning: 'פעולה בלתי הפיכה! מומלץ מאוד להתייעץ עם עורך דין מוזיקה לפני חתימה',
  },
  {
    id: 'e',
    label: 'חוזה ה׳ — קו-רייטינג חופשי',
    color: 'from-lime-500/20 to-lime-500/5 border-lime-500/30',
    badge: 'bg-lime-400/20 text-lime-300',
    icon: '🎵',
    summary: 'כתיבה משותפת ללא מחויבות מסחרית. כל שותף חופשי לעשות מה שירצה עם הגרסה שלו.',
    points: [
      'כל שותף מקבל עותק מלא לשימוש חופשי',
      'אין מחויבות לתמלוגים משותפים',
      'מתאים לשיתופי פעולה יצירתיים ללא מטרה מסחרית',
      'קל ופשוט לניהול',
    ],
    warning: null,
  },
]

export default function ContractsPage() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <div className="mb-10 text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-violet-400/10 border border-violet-400/20 mb-4">
          <FileText className="w-7 h-7 text-violet-400" />
        </div>
        <h1 className="text-3xl font-bold text-white mb-3">מדריך חוזי שיתוף פעולה</h1>
        <p className="text-white/50 max-w-lg mx-auto">
          כל מה שאתה צריך לדעת על סוגי ההסכמים בפלטפורמה. הבנה נכונה של החוזים מבטיחה שיתוף פעולה הוגן ובטוח.
        </p>
      </div>

      {/* Disclaimer */}
      <div className="glass rounded-2xl p-4 mb-8 flex gap-3 border border-amber-500/20">
        <Info className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
        <p className="text-sm text-white/60">
          המידע כאן הוא לצרכי הנחיה בלבד ואינו ייעוץ משפטי. לפרויקטים בעלי ערך מסחרי, מומלץ להתייעץ עם עורך דין מוזיקה מוסמך.
        </p>
      </div>

      <div className="space-y-6">
        {contracts.map((c) => (
          <div key={c.id} className={`glass rounded-2xl p-6 border bg-gradient-to-br ${c.color}`}>
            <div className="flex items-start gap-4">
              <div className="text-3xl">{c.icon}</div>
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <h2 className="text-lg font-bold text-white">{c.label}</h2>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${c.badge}`}>חוזה {c.id.toUpperCase()}</span>
                </div>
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
          </div>
        ))}
      </div>
    </div>
  )
}
