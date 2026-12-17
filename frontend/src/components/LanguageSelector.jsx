import { useTranslation } from 'react-i18next'

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिंदी' },
  { code: 'mr', label: 'मराठी' },
]

function LanguageSelector({ onLanguageChange }) {
  const { i18n, t } = useTranslation()

  const handleSelect = (code) => {
    i18n.changeLanguage(code)
    localStorage.setItem('saksham_lang', code)
    document.documentElement.lang = code

    if (onLanguageChange) {
      onLanguageChange(code)
    }
  }

  return (
    <div
      role="group"
      aria-label={t('selectLanguage')}
      className="flex flex-wrap gap-3"
    >
      {LANGUAGES.map((lang) => {
        const isActive = i18n.language === lang.code
        return (
          <button
            key={lang.code}
            type="button"
            aria-pressed={isActive}
            onClick={() => handleSelect(lang.code)}
            className={`min-h-[48px] px-5 py-2.5 rounded-xl text-lg font-semibold border-2 transition cursor-pointer focus:outline-none focus:ring-4 focus:ring-sky-400 ${
              isActive
                ? 'bg-sky-500 text-slate-950 border-sky-300'
                : 'bg-slate-800 text-white border-slate-600 hover:border-sky-400'
            }`}
          >
            {lang.label}
          </button>
        )
      })}
    </div>
  )
}

export default LanguageSelector