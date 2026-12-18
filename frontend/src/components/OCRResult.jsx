import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { speakText, stopSpeaking } from '../utils/speech'

function OCRResult({ result, fallbackSpeechLang = 'en' }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)

  if (!result) return null

  const speechLang =
    result.language && result.language !== 'auto'
      ? result.language
      : fallbackSpeechLang

  const handleCopy = async () => {
    if (!result.extracted_text || !navigator.clipboard) return
    try {
      await navigator.clipboard.writeText(result.extracted_text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard blocked in some non-HTTPS contexts
    }
  }

  return (
    <section
      role="status"
      aria-live="polite"
      className="saksham-card p-6 rounded-2xl bg-slate-900 border-2 border-sky-400 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl font-bold text-sky-300">
          {t('ocrResultTitle')}
        </h2>
        <span className="px-3 py-1 rounded-lg bg-slate-800 text-slate-300 text-sm font-mono">
          {result.language} • {t('ocrConfidence')}: {result.confidence}% •{' '}
          {result.engine}
        </span>
      </div>

      {result.is_blurry && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-amber-950 border-2 border-amber-400 text-amber-100 text-lg font-semibold"
        >
          ⚠️ {t('ocrBlurWarning')}
        </div>
      )}

      {result.warning_message && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-amber-950/80 border-2 border-amber-400 text-amber-100 text-lg"
        >
          ℹ️ {result.warning_message}
        </div>
      )}

      <div className="p-5 rounded-xl bg-slate-950 border-2 border-slate-700">
        {result.extracted_text ? (
          <p className="text-xl leading-relaxed text-white whitespace-pre-wrap">
            {result.extracted_text}
          </p>
        ) : (
          <p className="text-lg text-slate-400 italic">
            {t('ocrNoTextFallback')}
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        {result.extracted_text && (
          <>
            <button
              type="button"
              onClick={() => speakText(result.extracted_text, speechLang)}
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

            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[52px] px-6 rounded-xl bg-slate-800 border-2 border-slate-500 text-white text-lg font-semibold hover:border-sky-400 cursor-pointer focus:outline-none focus:ring-4 focus:ring-sky-400"
            >
              📋 {copied ? t('copiedText') : t('copyText')}
            </button>
          </>
        )}
      </div>
    </section>
  )
}

export default OCRResult