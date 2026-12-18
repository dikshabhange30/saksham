import { useTranslation } from 'react-i18next'
import { speakText, stopSpeaking } from '../utils/speech'

function CurrencyResult({ result, fallbackSpeechLang = 'en' }) {
  const { t } = useTranslation()

  if (!result) return null

  const speechLang = result.language || fallbackSpeechLang
  const isConfirmed = !result.is_uncertain && result.denomination !== null

  return (
    <section
      role="status"
      aria-live="polite"
      className={`saksham-card p-6 rounded-2xl bg-slate-900 border-2 space-y-5 ${
        isConfirmed ? 'border-emerald-400' : 'border-amber-400'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          className={`text-2xl font-bold ${
            isConfirmed ? 'text-emerald-300' : 'text-amber-300'
          }`}
        >
          {isConfirmed
            ? t('currencyResultTitle')
            : `⚠️ ${t('currencyUncertainTitle')}`}
        </h2>
        <span className="px-3 py-1 rounded-lg bg-slate-800 text-slate-300 text-sm font-mono">
          {result.language} • {t('ocrConfidence')}: {result.confidence}% •{' '}
          {result.engine}
        </span>
      </div>

      {isConfirmed && (
        <div className="p-6 rounded-2xl bg-emerald-950/60 border-2 border-emerald-400 text-center">
          <p className="text-5xl font-extrabold tracking-tight text-emerald-300">
            ₹{result.denomination}
          </p>
          <p className="text-lg font-semibold text-emerald-100 mt-1">
            {result.currency_code}
          </p>
        </div>
      )}

      {result.is_too_dark && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-amber-950 border-2 border-amber-400 text-amber-100 text-lg font-semibold"
        >
          ⚠️ {t('currencyDarkWarning')}
        </div>
      )}

      {result.is_blurry && !result.is_too_dark && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-amber-950 border-2 border-amber-400 text-amber-100 text-lg font-semibold"
        >
          ⚠️ {t('ocrBlurWarning')}
        </div>
      )}

      <p className="text-xl leading-relaxed text-white">
        {result.spoken_message}
      </p>

      {result.disclaimer && (
        <p className="p-4 rounded-xl bg-slate-950 border border-slate-700 text-base text-slate-300">
          ℹ️ <strong>{t('currencyDisclaimerLabel')}:</strong> {result.disclaimer}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => speakText(result.spoken_message, speechLang)}
          className="min-h-[52px] px-6 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-lg font-bold cursor-pointer focus:outline-none focus:ring-4 focus:ring-white"
        >
          🔊 {t('replaySpeech')}
        </button>

        <button
          type="button"
          onClick={stopSpeaking}
          className="min-h-[52px] px-6 rounded-xl bg-slate-800 border-2 border-amber-400 text-amber-200 text-lg font-semibold hover:bg-amber-950 cursor-pointer focus:outline-none focus:ring-4 focus:ring-white"
        >
          🔇 {t('stopSpeech')}
        </button>
      </div>
    </section>
  )
}

export default CurrencyResult