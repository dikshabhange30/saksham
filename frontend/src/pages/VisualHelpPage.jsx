import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../hooks/useAuth'
import api from '../services/api'
import CameraCapture from '../components/CameraCapture'
import { speakText, stopSpeaking } from '../utils/speech'

function VisualHelpPage() {
  const { t, i18n } = useTranslation()
  const { preferences } = useAuth()

  const [selectedFile, setSelectedFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [question, setQuestion] = useState('')
  const [result, setResult] = useState(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [error, setError] = useState('')

  // Free browser memory when preview image changes or page closes
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  const handleImageSelected = (file) => {
    setSelectedFile(file)
    setPreviewUrl(URL.createObjectURL(file))
    setResult(null)
    setError('')
  }

  const handleAnalyze = async (e) => {
    e.preventDefault()
    if (!selectedFile || analyzing) return

    setAnalyzing(true)
    setError('')

    try {
      const formData = new FormData()
      formData.append('image', selectedFile)
      if (question.trim()) {
        formData.append('question', question.trim())
      }

      const res = await api.post('/visual/describe', formData)
      const data = res.data
      setResult(data)

      const speechLang = data.language || preferences?.ui_language || i18n.language
      const spokenMessage = data.safety_note
        ? `${data.safety_note}. ${data.description}`
        : data.description

      if (preferences?.read_aloud) {
        speakText(spokenMessage, speechLang)
      }
    } catch (err) {
      const detail = err.response?.data?.detail
      setError(typeof detail === 'string' ? detail : t('visualError'))
    } finally {
      setAnalyzing(false)
    }
  }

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

        {/* Camera & Upload Controls */}
        <section className="saksham-card p-6 rounded-2xl bg-slate-900 border-2 border-slate-700 space-y-5">
          <CameraCapture
            disabled={analyzing}
            onImageSelected={handleImageSelected}
          />

          {previewUrl && (
            <form onSubmit={handleAnalyze} className="space-y-5 pt-4 border-t border-slate-700">
              <img
                src={previewUrl}
                alt={t('capturedPreviewAlt')}
                className="w-full max-h-[380px] rounded-2xl border-2 border-slate-600 bg-black object-contain"
              />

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
                  disabled={analyzing}
                  className="w-full min-h-[56px] px-4 rounded-xl bg-slate-800 border-2 border-slate-600 text-white text-lg focus:outline-none focus:ring-4 focus:ring-sky-400"
                />
              </div>

              <button
                type="submit"
                disabled={analyzing}
                className="w-full min-h-[64px] px-6 py-4 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-2xl font-bold border-2 border-emerald-200 cursor-pointer disabled:opacity-60 focus:outline-none focus:ring-4 focus:ring-white"
              >
                {analyzing ? t('analyzing') : `✨ ${t('describeButton')}`}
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

        {/* Accessible Scene Description Output */}
        {result && (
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
                {result.language} • {result.engine}
              </span>
            </div>

            {result.safety_note && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-amber-950 border-2 border-amber-400 text-amber-100 text-xl font-semibold"
              >
                ⚠️ {t('safetyAlert')}: {result.safety_note}
              </div>
            )}

            <p className="text-xl leading-relaxed text-white">
              {result.description}
            </p>

            {result.objects_detected?.length > 0 && (
              <div className="space-y-2">
                <p className="text-lg font-semibold text-slate-300">
                  {t('objectsDetected')}:
                </p>
                <div className="flex flex-wrap gap-2">
                  {result.objects_detected.map((item, idx) => (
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
                  result.safety_note
                    ? `${result.safety_note}. ${result.description}`
                    : result.description,
                  result.language || i18n.language,
                )
              }
              className="min-h-[52px] px-6 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-lg font-bold cursor-pointer focus:outline-none focus:ring-4 focus:ring-white"
            >
              🔊 {t('replaySpeech')}
            </button>
          </section>
        )}
      </main>
    </div>
  )
}

export default VisualHelpPage