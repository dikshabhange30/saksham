import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../hooks/useAuth'
import api from '../services/api'
import CameraCapture from '../components/CameraCapture'
import OCRResult from '../components/OCRResult'
import CurrencyResult from '../components/CurrencyResult'
import { speakText, stopSpeaking } from '../utils/speech'

function VisualHelpPage() {
  const { t, i18n } = useTranslation()
  const { preferences } = useAuth()

  const [mode, setMode] = useState('scene') // 'scene' | 'ocr' | 'currency'
  const [selectedFile, setSelectedFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [question, setQuestion] = useState('')
  const [selectedOcrLang, setSelectedOcrLang] = useState('')
  const [sceneResult, setSceneResult] = useState(null)
  const [ocrResult, setOcrResult] = useState(null)
  const [currencyResult, setCurrencyResult] = useState(null)
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState('')

  const activeOcrLang = selectedOcrLang || preferences?.ui_language || 'en'
  const fallbackSpeechLang = preferences?.ui_language || i18n.language

  const ocrLanguageOptions = [
    { code: 'en', label: 'English' },
    { code: 'hi', label: 'हिंदी' },
    { code: 'mr', label: 'मराठी' },
    { code: 'auto', label: t('ocrLangAuto') },
  ]

  // Free browser memory when preview image changes or page closes
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  const handleModeSwitch = (nextMode) => {
    setMode(nextMode)
    setError('')
    stopSpeaking()
  }

  const handleImageSelected = (file) => {
    setSelectedFile(file)
    setPreviewUrl(URL.createObjectURL(file))
    setSceneResult(null)
    setOcrResult(null)
    setCurrencyResult(null)
    setError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!selectedFile || processing) return

    setProcessing(true)
    setError('')

    try {
      const formData = new FormData()
      formData.append('image', selectedFile)

      if (mode === 'scene') {
        if (question.trim()) {
          formData.append('question', question.trim())
        }
        const res = await api.post('/visual/describe', formData)
        const data = res.data
        setSceneResult(data)

        const speechLang = data.language || fallbackSpeechLang
        const spokenMessage = data.safety_note
          ? `${data.safety_note}. ${data.description}`
          : data.description

        if (preferences?.read_aloud) {
          speakText(spokenMessage, speechLang)
        }
      } else if (mode === 'ocr') {
        formData.append('language', activeOcrLang)
        const res = await api.post('/ocr/extract', formData)
        const data = res.data
        setOcrResult(data)

        const speechLang =
          data.language && data.language !== 'auto'
            ? data.language
            : fallbackSpeechLang

        if (data.extracted_text) {
          speakText(data.extracted_text, speechLang)
        } else if (data.warning_message) {
          speakText(data.warning_message, fallbackSpeechLang)
        }
      } else {
        const res = await api.post('/currency/recognize', formData)
        const data = res.data
        setCurrencyResult(data)

        const speechLang = data.language || fallbackSpeechLang
        if (data.spoken_message) {
          speakText(data.spoken_message, speechLang)
        }
      }
    } catch (err) {
      const detail = err.response?.data?.detail
      const fallbackErr =
        mode === 'scene'
          ? t('visualError')
          : mode === 'ocr'
            ? t('ocrError')
            : t('currencyError')
      setError(typeof detail === 'string' ? detail : fallbackErr)
    } finally {
      setProcessing(false)
    }
  }

  const submitButtonLabel = () => {
    if (processing) {
      if (mode === 'scene') return t('analyzing')
      if (mode === 'ocr') return t('extractingText')
      return t('identifyingCurrency')
    }
    if (mode === 'scene') return `✨ ${t('describeButton')}`
    if (mode === 'ocr') return `🔊 ${t('extractTextButton')}`
    return `💵 ${t('identifyCurrencyButton')}`
  }

  const submitButtonStyle =
    mode === 'scene'
      ? 'bg-emerald-400 hover:bg-emerald-300 border-emerald-200'
      : mode === 'ocr'
        ? 'bg-sky-400 hover:bg-sky-300 border-sky-200'
        : 'bg-amber-400 hover:bg-amber-300 border-amber-200'

  return (
    <div className="saksham-shell min-h-screen bg-slate-950 text-white p-6">
      <header className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-4 pb-6 border-b-2 border-slate-800">
        <div>
          <h1 className="text-3xl font-bold text-emerald-400">
            {t('visualTitle')}
          </h1>
          <p className="text-lg text-slate-300">{t('visualSubtitle')}</p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={stopSpeaking}
            className="min-h-[48px] px-4 rounded-xl bg-slate-800 border-2 border-amber-400 text-amber-200 text-lg font-semibold hover:bg-amber-950 cursor-pointer focus:outline-none focus:ring-4 focus:ring-white"
          >
            🔇 {t('stopSpeech')}
          </button>
          <Link
            to="/dashboard"
            className="inline-flex items-center min-h-[48px] px-5 rounded-xl bg-slate-800 border-2 border-sky-400 text-sky-200 text-lg font-semibold hover:bg-sky-950 focus:outline-none focus:ring-4 focus:ring-white"
          >
            ← {t('backToDashboard')}
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto pt-6 space-y-6">
        <p className="p-4 rounded-xl bg-slate-900 border border-slate-700 text-base text-slate-300">
          🔒 {t('privacyNotice')}
        </p>

        {/* Accessible 3-Mode Switcher: Scene, Document OCR, Indian Currency */}
        <div
          role="group"
          aria-label={t('visualTitle')}
          className="grid grid-cols-1 sm:grid-cols-3 gap-4"
        >
          <button
            type="button"
            aria-pressed={mode === 'scene'}
            onClick={() => handleModeSwitch('scene')}
            className={`min-h-[60px] px-5 py-4 rounded-2xl text-xl font-bold border-2 transition cursor-pointer focus:outline-none focus:ring-4 focus:ring-white ${
              mode === 'scene'
                ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                : 'bg-slate-900 text-white border-slate-700 hover:border-emerald-400'
            }`}
          >
            👁️ {t('modeDescribeScene')}
          </button>

          <button
            type="button"
            aria-pressed={mode === 'ocr'}
            onClick={() => handleModeSwitch('ocr')}
            className={`min-h-[60px] px-5 py-4 rounded-2xl text-xl font-bold border-2 transition cursor-pointer focus:outline-none focus:ring-4 focus:ring-white ${
              mode === 'ocr'
                ? 'bg-sky-400 text-slate-950 border-sky-200'
                : 'bg-slate-900 text-white border-slate-700 hover:border-sky-400'
            }`}
          >
            📄 {t('modeReadDocument')}
          </button>

          <button
            type="button"
            aria-pressed={mode === 'currency'}
            onClick={() => handleModeSwitch('currency')}
            className={`min-h-[60px] px-5 py-4 rounded-2xl text-xl font-bold border-2 transition cursor-pointer focus:outline-none focus:ring-4 focus:ring-white ${
              mode === 'currency'
                ? 'bg-amber-400 text-slate-950 border-amber-200'
                : 'bg-slate-900 text-white border-slate-700 hover:border-amber-400'
            }`}
          >
            💵 {t('modeIdentifyCurrency')}
          </button>
        </div>

        {/* Reusable Camera & Upload Controls */}
        <section className="saksham-card p-6 rounded-2xl bg-slate-900 border-2 border-slate-700 space-y-5">
          {mode === 'currency' && (
            <p className="text-lg text-amber-200 font-medium">
              💡 {t('currencyHint')}
            </p>
          )}

          <CameraCapture
            disabled={processing}
            onImageSelected={handleImageSelected}
          />

          {previewUrl && (
            <form
              onSubmit={handleSubmit}
              className="space-y-5 pt-4 border-t border-slate-700"
            >
              <img
                src={previewUrl}
                alt={t('capturedPreviewAlt')}
                className="w-full max-h-[380px] rounded-2xl border-2 border-slate-600 bg-black object-contain"
              />

              {mode === 'scene' && (
                <div>
                  <label
                    htmlFor="visual-question"
                    className="block text-lg font-semibold mb-2"
                  >
                    {t('followUpLabel')}
                  </label>
                  <input
                    id="visual-question"
                    type="text"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder={t('followUpPlaceholder')}
                    disabled={processing}
                    className="w-full min-h-[56px] px-4 rounded-xl bg-slate-800 border-2 border-slate-600 text-white text-lg focus:outline-none focus:ring-4 focus:ring-sky-400"
                  />
                </div>
              )}

              {mode === 'ocr' && (
                <div className="space-y-3">
                  <p className="text-lg font-semibold">
                    {t('ocrLanguageLabel')}
                  </p>
                  <div
                    role="group"
                    aria-label={t('ocrLanguageLabel')}
                    className="flex flex-wrap gap-3"
                  >
                    {ocrLanguageOptions.map((opt) => {
                      const active = activeOcrLang === opt.code
                      return (
                        <button
                          key={opt.code}
                          type="button"
                          aria-pressed={active}
                          disabled={processing}
                          onClick={() => setSelectedOcrLang(opt.code)}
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
              )}

              <button
                type="submit"
                disabled={processing}
                className={`w-full min-h-[64px] px-6 py-4 rounded-2xl text-slate-950 text-2xl font-bold border-2 cursor-pointer disabled:opacity-60 focus:outline-none focus:ring-4 focus:ring-white ${submitButtonStyle}`}
              >
                {submitButtonLabel()}
              </button>
            </form>
          )}
        </section>

        {error && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-950 border-2 border-red-400 text-red-100 text-lg"
          >
            {error}
          </div>
        )}

        {/* Scene Description Output */}
        {mode === 'scene' && sceneResult && (
          <section
            role="status"
            aria-live="polite"
            className="saksham-card p-6 rounded-2xl bg-slate-900 border-2 border-emerald-400 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-2xl font-bold text-emerald-300">
                {t('visualResultTitle')}
              </h2>
              <span className="px-3 py-1 rounded-lg bg-slate-800 text-slate-300 text-sm font-mono">
                {sceneResult.language} • {sceneResult.engine}
              </span>
            </div>

            {sceneResult.safety_note && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-amber-950 border-2 border-amber-400 text-amber-100 text-xl font-semibold"
              >
                ⚠️ {t('safetyAlert')}: {sceneResult.safety_note}
              </div>
            )}

            <p className="text-xl leading-relaxed text-white">
              {sceneResult.description}
            </p>

            {sceneResult.objects_detected?.length > 0 && (
              <div className="space-y-2">
                <p className="text-lg font-semibold text-slate-300">
                  {t('objectsDetected')}:
                </p>
                <div className="flex flex-wrap gap-2">
                  {sceneResult.objects_detected.map((item, idx) => (
                    <span
                      key={`${item}-${idx}`}
                      className="px-4 py-1.5 rounded-xl bg-slate-800 border border-slate-600 text-base font-medium text-sky-200"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() =>
                speakText(
                  sceneResult.safety_note
                    ? `${sceneResult.safety_note}. ${sceneResult.description}`
                    : sceneResult.description,
                  sceneResult.language || fallbackSpeechLang,
                )
              }
              className="min-h-[52px] px-6 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-lg font-bold cursor-pointer focus:outline-none focus:ring-4 focus:ring-white"
            >
              🔊 {t('replaySpeech')}
            </button>
          </section>
        )}

        {/* Document Reader (OCR) Output */}
        {mode === 'ocr' && (
          <OCRResult
            result={ocrResult}
            fallbackSpeechLang={fallbackSpeechLang}
          />
        )}

        {/* Indian Currency Recognition Output */}
        {mode === 'currency' && (
          <CurrencyResult
            result={currencyResult}
            fallbackSpeechLang={fallbackSpeechLang}
          />
        )}
      </main>
    </div>
  )
}

export default VisualHelpPage