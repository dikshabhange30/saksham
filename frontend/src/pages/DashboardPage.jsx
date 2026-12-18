import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../hooks/useAuth'
import LanguageSelector from '../components/LanguageSelector'
import { speakText } from '../utils/speech'

function DashboardPage() {
  const { t, i18n } = useTranslation()
  const { user, preferences, logout, updatePreferences } = useAuth()
  const navigate = useNavigate()

  const handleLanguageChange = async (code) => {
    try {
      await updatePreferences({ ui_language: code })
    } catch {
      // Language still updates locally even if network hiccups
    }
  }

  const cards = [
    {
      id: 'assistant',
      title: t('cardAssistantTitle'),
      desc: t('cardAssistantDesc'),
      accent: 'border-sky-400 hover:bg-sky-950/60',
      route: '/assistant',
    },
    {
      id: 'visual',
      title: t('cardVisualTitle'),
      desc: t('cardVisualDesc'),
      accent: 'border-emerald-400 hover:bg-emerald-950/60',
      route: '/visual',
    },
    {
      id: 'communication',
      title: t('cardCommTitle'),
      desc: t('cardCommDesc'),
      accent: 'border-amber-400 hover:bg-amber-950/60',
      route: '/communication',
    },
    {
      id: 'emergency',
      title: t('cardEmergencyTitle'),
      desc: t('cardEmergencyDesc'),
      accent: 'border-rose-400 hover:bg-rose-950/60',
      route: '/emergency',
    },
  ]

  const handleCardClick = (card) => {
    if (preferences?.read_aloud) {
      speakText(card.title, preferences.ui_language || i18n.language)
    }
    if (card.route) {
      navigate(card.route)
    }
  }

  return (
    <div className="saksham-shell min-h-screen bg-slate-950 text-white p-6">
      <header className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4 pb-6 border-b-2 border-slate-800">
        <div>
          <h1 className="text-3xl font-bold text-sky-400">{t('appName')}</h1>
          <p className="text-lg text-slate-300">
            {t('welcomeUser')},{' '}
            <strong className="text-white">{user?.full_name}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <LanguageSelector onLanguageChange={handleLanguageChange} />
          <Link
            to="/settings"
            className="inline-flex items-center min-h-[48px] px-4 rounded-xl bg-slate-800 border-2 border-sky-400 text-sky-200 text-lg font-semibold hover:bg-sky-950 focus:outline-none focus:ring-4 focus:ring-white"
          >
            ⚙️ {t('settingsButton')}
          </Link>
          <Link
            to="/reminders"
            className="inline-flex items-center min-h-[48px] px-4 rounded-xl bg-slate-800 border-2 border-violet-400 text-violet-200 text-lg font-semibold hover:bg-violet-950 focus:outline-none focus:ring-4 focus:ring-white"
          >
            ⏰ {t('remindersButton')}
          </Link>
          <button
            type="button"
            onClick={logout}
            className="min-h-[48px] px-5 rounded-xl bg-slate-800 border-2 border-rose-400 text-rose-200 text-lg font-semibold hover:bg-rose-950 cursor-pointer focus:outline-none focus:ring-4 focus:ring-rose-400"
          >
            {t('logout')}
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto pt-8 space-y-6">
        <p className="text-2xl font-semibold text-slate-100">
          {t('dashboardSubtitle')}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {cards.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => handleCardClick(card)}
              className={`saksham-card text-left p-8 rounded-2xl bg-slate-900 border-2 transition cursor-pointer focus:outline-none focus:ring-4 focus:ring-white ${card.accent}`}
            >
            <button
              type="button"
              onClick={() =>
                handleCardClick({
                  title: t('cardRemindersTitle'),
                  route: '/reminders',
                })
              }
              className="saksham-card w-full text-left p-6 rounded-2xl bg-slate-900 border-2 border-violet-400 hover:bg-violet-950/60 transition cursor-pointer flex flex-wrap items-center justify-between gap-4 focus:outline-none focus:ring-4 focus:ring-white"
            >
              <div>
                <h2 className="text-2xl font-bold text-white mb-1">
                  ⏰ {t('cardRemindersTitle')}
                </h2>
                {!preferences?.simplified_mode && (
                  <p className="text-lg text-slate-300">{t('cardRemindersDesc')}</p>
                )}
              </div>
              <span className="inline-block px-4 py-1.5 rounded-lg bg-slate-800 text-violet-200 text-sm font-semibold">
                {t('openNow')}
              </span>
            </button>
              <h2 className="text-2xl font-bold text-white mb-2">
                {card.title}
              </h2>
              {!preferences?.simplified_mode && (
                <p className="text-lg text-slate-300 mb-4">{card.desc}</p>
              )}
              <span className="inline-block px-3 py-1 rounded-lg bg-slate-800 text-slate-200 text-sm font-semibold">
                {card.route ? t('openNow') : t('comingSoon')}
              </span>
            </button>
          ))}
        </div>
      </main>
    </div>
  )
}

export default DashboardPage