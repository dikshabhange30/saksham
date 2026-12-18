import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../hooks/useAuth'
import api from '../services/api'
import VoiceInput from '../components/VoiceInput'
import ISLSignPlayer from '../components/ISLSignPlayer'
import { speakText, stopSpeaking } from '../utils/speech'

const SPOKEN_LANGS = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिंदी' },
  { code: 'mr', label: 'मराठी' },
]

function CommunicationPage() {
  const { t, i18n } = useTranslation()
  const { preferences, updatePreferences } = useAuth()

  const [mode, setMode] = useState('speech_to_isl') // 'speech_to_isl' | 'tts' | 'stt'
  const [islText, setIslText] = useState('')
  const [islResult, setIslResult] = useState(null)
  const [islRunId, setIslRunId] = useState(0)
  const [converting, setConverting] = useState(false)
  const [error, setError] = useState('')

  // Quick AAC phrases & verified ISL dictionary from backend
  const [quickPhrases, setQuickPhrases] = useState([])
  const [lexicon, setLexicon] = useState([])
  const [showLexicon, setShowLexicon] = useState(false)
  const [lexiconQuery, setLexiconQuery] = useState('')

  // Text-to-Speech & Live Captions state
  const [ttsText, setTtsText] = useState('')
  const [captions, setCaptions] = useState([])

  const spokenLang = preferences?.spoken_language || 'en'
  const uiLang = preferences?.ui_language || i18n.language || 'en'

  useEffect(() => {
    let isMounted = true
    Promise.all([
      api.get('/communication/quick-phrases'),
      api.get('/communication/isl/lexicon'),
    ])
      .then(([phrasesRes, lexRes]) => {
        if (!isMounted) return
        setQuickPhrases(phrasesRes.data.phrases || [])
        setLexicon(lexRes.data || [])
      })
      .catch(() => {
        // Non-blocking: core tools remain usable even if preload fails
      })

    return () => {
      isMounted = false
    }
  }, [uiLang])

  const runTextToISL = async (rawText) => {
    const trimmed = rawText.trim()
    if (!trimmed || converting) return

    setError('')
    setConverting(true)
    setIslText(trimmed)

    try {
      const res = await api.post('/communication/text-to-isl', {
        text: trimmed,
        source_language: spokenLang,
      })
      setIslResult(res.data)
      setIslRunId((prev) => prev + 1)
      setMode('speech_to_isl')
    } catch (err) {
      const detail = err.response?.data?.detail
      setError(typeof detail === 'string' ? detail : t('commError'))
    } finally {
      setConverting(false)
    }
  }

  const handleIslSubmit = (e) => {
    e.preventDefault()
    runTextToISL(islText)
  }

  const handleTtsSubmit = (e) => {
    e.preventDefault()
    if (!ttsText.trim()) return
    speakText(ttsText.trim(), uiLang)
  }

  const handleCaptionCaptured = (transcript) => {
    setCaptions((prev) => [
      { id: `cap-${Date.now()}`, text: transcript },
      ...prev,
    ])
  }

  const filteredLexicon = lexicon.filter((entry) => {
    const q = lexiconQuery.trim().toLowerCase()
    if (!q) return true
    return (
      entry.gloss.toLowerCase().includes(q) ||
      entry.label.toLowerCase().includes(q) ||
      entry.category.toLowerCase().includes(q)
    )
  })

  return (
    <div className="saksham-shell min-h-screen bg-slate-950 text-white p-6">
      <header className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-4 pb-6 border-b-2 border-slate-800">
        <div>
          <h1 className="text-3xl font-bold text-amber-400">
            {t('commTitle')}
          </h1>
          <p className="text-lg text-slate-300">{t('commSubtitle')}</p>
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
        {/* Spoken Input Language Selector */}
        <section className="saksham-card p-5 rounded-2xl bg-slate-900 border-2 border-slate-700 space-y-3">
          <p className="text-lg font-bold">{t('spokenLanguage')}</p>
          <div
            role="group"
            aria-label={t('spokenLanguage')}
            className="flex flex-wrap gap-3"
          >
            {SPOKEN_LANGS.map((lang) => {
              const active = spokenLang === lang.code
              return (
                <button
                  key={lang.code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updatePreferences({ spoken_language: lang.code })}
                  className={`min-h-[48px] px-5 rounded-xl text-lg font-semibold border-2 cursor-pointer focus:outline-none focus:ring-4 focus:ring-sky-400 ${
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

        {/* Accessible 3-Mode Switcher */}
        <div
          role="group"
          aria-label={t('commTitle')}
          className="grid grid-cols-1 sm:grid-cols-3 gap-4"
        >
          <button
            type="button"
            aria-pressed={mode === 'speech_to_isl'}
            onClick={() => setMode('speech_to_isl')}
            className={`min-h-[60px] px-5 py-4 rounded-2xl text-xl font-bold border-2 transition cursor-pointer focus:outline-none focus:ring-4 focus:ring-white ${
              mode === 'speech_to_isl'
                ? 'bg-amber-400 text-slate-950 border-amber-200'
                : 'bg-slate-900 text-white border-slate-700 hover:border-amber-400'
            }`}
          >
            🤟 {t('modeSpeechToISL')}
          </button>

          <button
            type="button"
            aria-pressed={mode === 'tts'}
            onClick={() => setMode('tts')}
            className={`min-h-[60px] px-5 py-4 rounded-2xl text-xl font-bold border-2 transition cursor-pointer focus:outline-none focus:ring-4 focus:ring-white ${
              mode === 'tts'
                ? 'bg-sky-400 text-slate-950 border-sky-200'
                : 'bg-slate-900 text-white border-slate-700 hover:border-sky-400'
            }`}
          >
            🔊 {t('modeTextToSpeech')}
          </button>

          <button
            type="button"
            aria-pressed={mode === 'stt'}
            onClick={() => setMode('stt')}
            className={`min-h-[60px] px-5 py-4 rounded-2xl text-xl font-bold border-2 transition cursor-pointer focus:outline-none focus:ring-4 focus:ring-white ${
              mode === 'stt'
                ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                : 'bg-slate-900 text-white border-slate-700 hover:border-emerald-400'
            }`}
          >
            💬 {t('modeLiveCaptions')}
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-950 border-2 border-red-400 text-red-100 text-lg"
          >
            {error}
          </div>
        )}

        {/* MODE 1: Speech / Text -> Indian Sign Language (ISL) */}
        {mode === 'speech_to_isl' && (
          <div className="space-y-6">
            <section className="saksham-card p-6 rounded-2xl bg-slate-900 border-2 border-slate-700 space-y-5">
              <VoiceInput
                spokenLanguage={spokenLang}
                disabled={converting}
                onTranscript={(spoken) => runTextToISL(spoken)}
              />

              <form onSubmit={handleIslSubmit} className="space-y-3">
                <label
                  htmlFor="isl-text-input"
                  className="block text-lg font-semibold"
                >
                  {t('islInputLabel')}
                </label>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    id="isl-text-input"
                    type="text"
                    value={islText}
                    onChange={(e) => setIslText(e.target.value)}
                    placeholder={t('islInputPlaceholder')}
                    disabled={converting}
                    className="flex-1 min-h-[56px] px-4 rounded-xl bg-slate-800 border-2 border-slate-600 text-white text-lg focus:outline-none focus:ring-4 focus:ring-amber-400"
                  />
                  <button
                    type="submit"
                    disabled={converting || !islText.trim()}
                    className="min-h-[56px] px-8 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xl font-bold cursor-pointer disabled:opacity-50 focus:outline-none focus:ring-4 focus:ring-white"
                  >
                    {converting ? t('convertingISL') : `🤟 ${t('convertToISL')}`}
                  </button>
                </div>
              </form>
            </section>

            {islResult && <ISLSignPlayer key={islRunId} result={islResult} />}

            {/* Collapsible Verified ISL Dictionary Browser */}
            <section className="saksham-card p-6 rounded-2xl bg-slate-900 border-2 border-slate-700 space-y-4">
              <button
                type="button"
                aria-expanded={showLexicon}
                onClick={() => setShowLexicon((prev) => !prev)}
                className="w-full min-h-[52px] px-5 rounded-xl bg-slate-800 border-2 border-slate-500 hover:border-amber-400 text-white text-lg font-bold cursor-pointer focus:outline-none focus:ring-4 focus:ring-white"
              >
                📖{' '}
                {showLexicon
                  ? t('islDictionaryHide')
                  : `${t('islDictionaryToggle')} (${lexicon.length})`}
              </button>

              {showLexicon && (
                <div className="space-y-4 pt-2">
                  <input
                    type="search"
                    value={lexiconQuery}
                    onChange={(e) => setLexiconQuery(e.target.value)}
                    placeholder={t('islSearchPlaceholder')}
                    aria-label={t('islDictionaryToggle')}
                    className="w-full min-h-[52px] px-4 rounded-xl bg-slate-800 border-2 border-slate-600 text-white text-lg focus:outline-none focus:ring-4 focus:ring-amber-400"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {filteredLexicon.map((entry) => (
                      <button
                        key={entry.gloss}
                        type="button"
                        onClick={() => runTextToISL(entry.label)}
                        className="text-left p-4 rounded-xl bg-slate-950 border-2 border-slate-700 hover:border-amber-400 space-y-1 cursor-pointer focus:outline-none focus:ring-4 focus:ring-white"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xl font-bold text-white">
                            {entry.icon} {entry.label}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-slate-800 text-amber-300 font-mono text-xs">
                            {entry.gloss}
                          </span>
                        </div>
                        <p className="text-sm text-slate-300">{entry.hand_cue}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {/* MODE 2: Text-to-Speech & One-Tap Quick AAC Phrases */}
        {mode === 'tts' && (
          <div className="space-y-6">
            <section className="saksham-card p-6 rounded-2xl bg-slate-900 border-2 border-slate-700 space-y-4">
              <form onSubmit={handleTtsSubmit} className="space-y-4">
                <label
                  htmlFor="tts-textarea"
                  className="block text-xl font-bold"
                >
                  {t('ttsInputLabel')}
                </label>
                <textarea
                  id="tts-textarea"
                  rows={3}
                  value={ttsText}
                  onChange={(e) => setTtsText(e.target.value)}
                  placeholder={t('ttsInputPlaceholder')}
                  className="w-full p-4 rounded-xl bg-slate-800 border-2 border-slate-600 text-white text-xl focus:outline-none focus:ring-4 focus:ring-sky-400"
                />
                <div className="flex flex-wrap gap-3">
                  <button
                    type="submit"
                    disabled={!ttsText.trim()}
                    className="min-h-[56px] px-8 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-xl font-bold cursor-pointer disabled:opacity-50 focus:outline-none focus:ring-4 focus:ring-white"
                  >
                    🔊 {t('speakNowButton')}
                  </button>
                  <button
                    type="button"
                    disabled={!ttsText.trim() || converting}
                    onClick={() => runTextToISL(ttsText)}
                    className="min-h-[56px] px-6 rounded-xl bg-slate-800 border-2 border-amber-400 text-amber-200 text-lg font-bold hover:bg-amber-950 cursor-pointer disabled:opacity-50 focus:outline-none focus:ring-4 focus:ring-white"
                  >
                    🤟 {t('showISLButton')}
                  </button>
                </div>
              </form>
            </section>

            {/* Quick AAC Phrases Grid */}
            <section className="saksham-card p-6 rounded-2xl bg-slate-900 border-2 border-slate-700 space-y-4">
              <h2 className="text-2xl font-bold text-sky-300">
                {t('quickPhrasesTitle')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {quickPhrases.map((phrase) => (
                  <div
                    key={phrase.id}
                    className="p-4 rounded-2xl bg-slate-950 border-2 border-slate-700 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <span className="inline-block px-2.5 py-0.5 rounded-md bg-slate-800 text-xs uppercase tracking-wider text-sky-300 font-semibold mb-2">
                        {phrase.category}
                      </span>
                      <p className="text-xl font-semibold text-white">
                        {phrase.text}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => speakText(phrase.text, uiLang)}
                        className="flex-1 min-h-[48px] px-4 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-base font-bold cursor-pointer focus:outline-none focus:ring-4 focus:ring-white"
                      >
                        🔊 {t('speakNowButton')}
                      </button>
                      <button
                        type="button"
                        onClick={() => runTextToISL(phrase.text)}
                        className="min-h-[48px] px-4 rounded-xl bg-slate-800 border-2 border-amber-400 text-amber-200 text-base font-bold hover:bg-amber-950 cursor-pointer focus:outline-none focus:ring-4 focus:ring-white"
                      >
                        🤟 {t('showISLButton')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* MODE 3: Live Speech-to-Text Captions (for Deaf / Hard-of-Hearing Users) */}
        {mode === 'stt' && (
          <section className="saksham-card p-6 rounded-2xl bg-slate-900 border-2 border-emerald-400 space-y-5">
            <p className="text-lg text-slate-200">{t('captionsHint')}</p>

            <VoiceInput
              spokenLanguage={spokenLang}
              onTranscript={handleCaptionCaptured}
            />

            <div className="flex justify-end">
              <button
                type="button"
                disabled={captions.length === 0}
                onClick={() => setCaptions([])}
                className="min-h-[44px] px-4 rounded-xl bg-slate-800 border border-slate-500 text-slate-200 text-base font-semibold hover:border-rose-400 cursor-pointer disabled:opacity-40 focus:outline-none focus:ring-4 focus:ring-white"
              >
                🗑️ {t('clearCaptions')}
              </button>
            </div>

            <div
              role="log"
              aria-live="polite"
              aria-label={t('modeLiveCaptions')}
              className="space-y-4"
            >
              {captions.length === 0 ? (
                <p className="p-6 rounded-2xl bg-slate-950 border border-slate-700 text-xl text-slate-400 text-center">
                  {t('captionsEmpty')}
                </p>
              ) : (
                captions.map((item) => (
                  <article
                    key={item.id}
                    className="p-6 rounded-2xl bg-slate-950 border-2 border-emerald-400 space-y-4"
                  >
                    <p className="text-3xl font-bold leading-snug text-white">
                      {item.text}
                    </p>
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => runTextToISL(item.text)}
                        className="min-h-[48px] px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-base font-bold cursor-pointer focus:outline-none focus:ring-4 focus:ring-white"
                      >
                        🤟 {t('showISLButton')}
                      </button>
                      <button
                        type="button"
                        onClick={() => speakText(item.text, spokenLang)}
                        className="min-h-[48px] px-5 rounded-xl bg-slate-800 border border-sky-400 text-sky-200 text-base font-semibold hover:bg-sky-950 cursor-pointer focus:outline-none focus:ring-4 focus:ring-white"
                      >
                        🔊 {t('replaySpeech')}
                      </button>
                    </div>
                  </article>
                ))
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  )
}

export default CommunicationPage