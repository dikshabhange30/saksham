import { useTranslation } from 'react-i18next'
import { useAuth } from '../hooks/useAuth'
import LanguageSelector from '../components/LanguageSelector'

function DashboardPage() {
  const { t } = useTranslation()
  const { user, logout, updatePreferences } = useAuth()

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
    },
    {
      id: 'visual',
      title: t('cardVisualTitle'),
      desc: t('cardVisualDesc'),
      accent: 'border-emerald-400 hover:bg-emerald-950/60',
    },
    {
      id: 'communication',
      title: t('cardCommTitle'),
      desc: t('cardCommDesc'),
      accent: 'border-amber-400 hover:bg-amber-950/60',
    },
    {
      id: 'emergency',
      title: t('cardEmergencyTitle'),
      desc: t('cardEmergencyDesc'),
      accent: 'border-rose-400 hover:bg-rose-950/60',
    },
  ]

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6">
      <header className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4 pb-6 border-b-2 border-slate-800">
        <div>
          <h1 className="text-3xl font-bold text-sky-400">{t('appName')}</h1>
          <p className="text-lg text-slate-300">
            {t('welcomeUser')}, <strong className="text-white">{user?.full_name}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <LanguageSelector onLanguageChange={handleLanguageChange} />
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
              className={`text-left p-8 rounded-2xl bg-slate-900 border-2 transition cursor-pointer focus:outline-none focus:ring-4 focus:ring-white ${card.accent}`}
            >
              <h2 className="text-2xl font-bold text-white mb-2">{card.title}</h2>
              <p className="text-lg text-slate-300 mb-4">{card.desc}</p>
              <span className="inline-block px-3 py-1 rounded-lg bg-slate-800 text-slate-300 text-sm font-semibold">
                {t('comingSoon')}
              </span>
            </button>
          ))}
        </div>
      </main>
    </div>
  )
}

export default DashboardPage