import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../hooks/useAuth'
import api from '../services/api'
import VoiceInput from '../components/VoiceInput'
import { speakText, stopSpeaking } from '../utils/speech'

const SPOKEN_LANGS = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिंदी' },
  { code: 'mr', label: 'मराठी' },
]

const QUICK_COMMANDS = [
  'Change language to Marathi',
  'भाषा हिंदी करो',
  'Make the text bigger',
  'Enable high contrast',
  'Describe what is in front of me',
]

// Routes that already exist in our app right now
const READY_ROUTES = new Set(['/dashboard', '/settings', '/assistant', '/visual', '/communication','/emergency','/reminders',])

function AssistantPage() {
  const { t, i18n } = useTranslation()
  const { preferences, updatePreferences, syncPreferences } = useAuth()
  const navigate = useNavigate()

  const [inputText, setInputText] = useState('')
  const [messages, setMessages] = useState([])
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const spokenLang = preferences?.spoken_language || 'en'

  const sendCommand = async (rawText, usedVoice = false) => {
    const trimmed = rawText.trim()
    if (!trimmed || sending) return

    setError('')
    setSending(true)
    setInputText('')

    const userMsg = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    }
    setMessages((prev) => [...prev, userMsg])

    try {
      const res = await api.post('/assistant/command', {
        text: trimmed,
        spoken_language: spokenLang,
      })

      const data = res.data

      // Live-sync language, font size, or contrast if backend updated PostgreSQL
      if (data.updated_preferences) {
        syncPreferences(data.updated_preferences)
      }

      const replyLang =
        data.updated_preferences?.ui_language ||
        preferences?.ui_language ||
        i18n.language

      const isUpcomingRoute =
        data.action === 'NAVIGATE' &&
        data.target_route &&
        !READY_ROUTES.has(data.target_route)

      const botMsg = {
        id: `a-${Date.now()}`,
        sender: 'assistant',
        text: data.reply_text,
        intent: data.intent,
        engine: data.engine,
        upcomingNote: isUpcomingRoute ? t('moduleUpcomingNotice') : '',
        lang: replyLang,
      }
      setMessages((prev) => [...prev, botMsg])

      // Speak reply aloud when user spoke or has read_aloud enabled
      const shouldSpeak =
        usedVoice ||
        data.updated_preferences?.read_aloud ||
        preferences?.read_aloud
      if (shouldSpeak) {
        speakText(data.reply_text, replyLang)
      }

      // Navigate smoothly if target page is already built
      if (
        data.action === 'NAVIGATE' &&
        data.target_route &&
        READY_ROUTES.has(data.target_route)
      ) {
        setTimeout(() => navigate(data.target_route), 900)
      }
    } catch {
      setError(t('assistantError'))
    } finally {
      setSending(false)
    }
  }

  const handleFormSubmit = (e) => {
    e.preventDefault()
    sendCommand(inputText, false)
  }

  return (
    <div className="saksham-shell min-h-screen bg-slate-950 text-white p-6">
      <header className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-4 pb-6 border-b-2 border-slate-800">
        <div>
          <h1 className="text-3xl font-bold text-sky-400">
            {t('assistantTitle')}
          </h1>
          <p className="text-lg text-slate-300">{t('assistantHint')}</p>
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
        {/* Spoken Input Language Picker (separate from UI language) */}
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

        {/* Primary Voice & Text Controls */}
        <section className="saksham-card p-6 rounded-2xl bg-slate-900 border-2 border-slate-700 space-y-5">
          <VoiceInput
            spokenLanguage={spokenLang}
            disabled={sending}
            onTranscript={(spokenText) => sendCommand(spokenText, true)}
          />

          <form onSubmit={handleFormSubmit} className="space-y-3">
            <label
              htmlFor="assistant-text-input"
              className="block text-lg font-semibold"
            >
              {t('typeCommandLabel')}
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="assistant-text-input"
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={t('typeCommandPlaceholder')}
                disabled={sending}
                className="flex-1 min-h-[56px] px-4 rounded-xl bg-slate-800 border-2 border-slate-600 text-white text-lg focus:outline-none focus:ring-4 focus:ring-sky-400"
              />
              <button
                type="submit"
                disabled={sending || !inputText.trim()}
                className="min-h-[56px] px-8 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xl font-bold cursor-pointer disabled:opacity-50 focus:outline-none focus:ring-4 focus:ring-white"
              >
                {sending ? t('thinking') : t('sendCommand')}
              </button>
            </div>
          </form>

          {/* One-tap Quick Sample Commands */}
          <div className="space-y-2 pt-2">
            <p className="text-base font-semibold text-slate-300">
              {t('quickCommands')}:
            </p>
            <div className="flex flex-wrap gap-2">
              {QUICK_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  disabled={sending}
                  onClick={() => sendCommand(cmd, false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 border border-slate-600 hover:border-sky-400 text-slate-100 text-base font-medium cursor-pointer focus:outline-none focus:ring-4 focus:ring-sky-400"
                >
                  {cmd}
                </button>
              ))}
            </div>
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-950 border-2 border-red-400 text-red-100 text-lg"
          >
            {error}
          </div>
        )}

        {/* Accessible Conversation Log */}
        <section
          role="log"
          aria-live="polite"
          aria-label={t('assistantTitle')}
          className="space-y-4"
        >
          {messages.map((msg) => (
            <article
              key={msg.id}
              className={`saksham-card p-5 rounded-2xl border-2 space-y-2 ${
                msg.sender === 'user'
                  ? 'bg-slate-800 border-slate-600'
                  : 'bg-slate-900 border-sky-400'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-base uppercase tracking-wide text-sky-300">
                  {msg.sender === 'user' ? t('youLabel') : t('assistantLabel')}
                </strong>
                {msg.intent && (
                  <span className="px-3 py-1 rounded-lg bg-slate-800 text-slate-300 text-sm font-mono">
                    {msg.intent} • {msg.engine}
                  </span>
                )}
              </div>

              <p className="text-xl text-white">{msg.text}</p>

              {msg.upcomingNote && (
                <p className="text-base text-amber-300">{msg.upcomingNote}</p>
              )}

              {msg.sender === 'assistant' && (
                <button
                  type="button"
                  onClick={() => speakText(msg.text, msg.lang)}
                  className="mt-2 min-h-[44px] px-4 rounded-xl bg-slate-800 border border-sky-400 text-sky-200 text-base font-semibold hover:bg-sky-950 cursor-pointer focus:outline-none focus:ring-4 focus:ring-white"
                >
                  🔊 {t('replaySpeech')}
                </button>
              )}
            </article>
          ))}
        </section>
      </main>
    </div>
  )
}

export default AssistantPage