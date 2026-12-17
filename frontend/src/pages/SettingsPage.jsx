import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../hooks/useAuth'
import LanguageSelector from '../components/LanguageSelector'
import { speakText } from '../utils/speech'

const SPOKEN_LANGS = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिंदी' },
  { code: 'mr', label: 'मराठी' },
]

function SettingsPage() {
  const { t, i18n } = useTranslation()
  const { preferences, updatePreferences } = useAuth()
  const [statusMsg, setStatusMsg] = useState('')
  const [isError, setIsError] = useState(false)

  const handleUpdate = async (updates) => {
    setStatusMsg('')
    setIsError(false)
    try {
      const updated = await updatePreferences(updates)
      const msg = t('savedMessage')
      setStatusMsg(msg)
      if (updated.read_aloud) {
        speakText(msg, updated.ui_language || i18n.language)
      }
    } catch {
      setIsError(true)
      setStatusMsg(t('saveError'))
    }
  }

  const fontOptions = [
    { value: 'normal', label: t('sizeNormal') },
    { value: 'large', label: t('sizeLarge') },
    { value: 'extra_large', label: t('sizeExtraLarge') },
  ]

  const buttonOptions = [
    { value: 'normal', label: t('sizeNormal') },
    { value: 'large', label: t('sizeLarge') },
  ]

  const toggles = [
    { key: 'high_contrast', label: t('highContrast') },
    { key: 'simplified_mode', label: t('simplifiedMode') },
    { key: 'read_aloud', label: t('readAloud') },
  ]

  return (
    <div className="saksham-shell min-h-screen bg-slate-950 text-white p-6">
      <header className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-4 pb-6 border-b-2 border-slate-800">
        <h1 className="text-3xl font-bold text-sky-400">{t('settingsTitle')}</h1>
        <Link
          to="/dashboard"
          className="inline-flex items-center min-h-[48px] px-5 rounded-xl bg-slate-800 border-2 border-sky-400 text-sky-200 text-lg font-semibold hover:bg-sky-950 focus:outline-none focus:ring-4 focus:ring-white"
        >
          ← {t('backToDashboard')}
        </Link>
      </header>

      <main className="max-w-4xl mx-auto pt-8 space-y-6">
        {statusMsg && (
          <div
            role="status"
            aria-live="polite"
            className={`p-4 rounded-xl border-2 text-lg font-semibold ${
              isError
                ? 'bg-red-950 border-red-400 text-red-100'
                : 'bg-emerald-950 border-emerald-400 text-emerald-100'
            }`}
          >
            {statusMsg}
          </div>
        )}

        {/* Interface Language */}
        <section className="saksham-card p-6 rounded-2xl bg-slate-900 border-2 border-slate-700 space-y-3">
          <h2 className="text-xl font-bold">{t('selectLanguage')}</h2>
          <LanguageSelector
            onLanguageChange={(code) => handleUpdate({ ui_language: code })}
          />
        </section>

        {/* Spoken Input Language (independent of UI language) */}
        <section className="saksham-card p-6 rounded-2xl bg-slate-900 border-2 border-slate-700 space-y-3">
          <h2 className="text-xl font-bold">{t('spokenLanguage')}</h2>
          <div role="group" aria-label={t('spokenLanguage')} className="flex flex-wrap gap-3">
            {SPOKEN_LANGS.map((lang) => {
              const active = preferences?.spoken_language === lang.code
              return (
                <button
                  key={lang.code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleUpdate({ spoken_language: lang.code })}
                  className={`min-h-[48px] px-5 py-2.5 rounded-xl text-lg font-semibold border-2 cursor-pointer focus:outline-none focus:ring-4 focus:ring-sky-400 ${
                    active
                      ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                      : 'bg-slate-800 text-white border-slate-600 hover:border-emerald-400'
                  }`}
                >
                  {lang.label}
                </button>
              )
            })}
          </div>
        </section>

        {/* Text Size & Button Size */}
        <section className="saksham-card p-6 rounded-2xl bg-slate-900 border-2 border-slate-700 space-y-6">
          <div className="space-y-3">
            <h2 className="text-xl font-bold">{t('textSize')}</h2>
            <div role="group" aria-label={t('textSize')} className="flex flex-wrap gap-3">
              {fontOptions.map((opt) => {
                const active = preferences?.font_size === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleUpdate({ font_size: opt.value })}
                    className={`min-h-[48px] px-5 py-2.5 rounded-xl text-lg font-semibold border-2 cursor-pointer focus:outline-none focus:ring-4 focus:ring-sky-400 ${
                      active
                        ? 'bg-sky-400 text-slate-950 border-sky-200'
                        : 'bg-slate-800 text-white border-slate-600 hover:border-sky-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-700">
            <h2 className="text-xl font-bold">{t('buttonSize')}</h2>
            <div role="group" aria-label={t('buttonSize')} className="flex flex-wrap gap-3">
              {buttonOptions.map((opt) => {
                const active = preferences?.button_size === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleUpdate({ button_size: opt.value })}
                    className={`min-h-[48px] px-5 py-2.5 rounded-xl text-lg font-semibold border-2 cursor-pointer focus:outline-none focus:ring-4 focus:ring-sky-400 ${
                      active
                        ? 'bg-sky-400 text-slate-950 border-sky-200'
                        : 'bg-slate-800 text-white border-slate-600 hover:border-sky-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
          </div>
        </section>

        {/* Accessibility Toggles */}
        <section className="saksham-card p-6 rounded-2xl bg-slate-900 border-2 border-slate-700 space-y-4">
          {toggles.map((item) => {
            const isOn = Boolean(preferences?.[item.key])
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-4 py-2 border-b last:border-b-0 border-slate-800"
              >
                <span className="text-xl font-semibold">{item.label}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isOn}
                  onClick={() => handleUpdate({ [item.key]: !isOn })}
                  className={`min-w-[104px] min-h-[48px] px-5 rounded-xl text-lg font-bold border-2 cursor-pointer focus:outline-none focus:ring-4 focus:ring-white ${
                    isOn
                      ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                      : 'bg-slate-800 text-slate-200 border-slate-600'
                  }`}
                >
                  {isOn ? t('enabled') : t('disabled')}
                </button>
              </div>
            )
          })}
        </section>
      </main>
    </div>
  )
}

export default SettingsPage