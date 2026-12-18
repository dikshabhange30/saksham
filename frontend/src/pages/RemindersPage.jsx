import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../hooks/useAuth'
import api from '../services/api'
import { speakText, stopSpeaking } from '../utils/speech'

const CATEGORY_ICONS = {
  medication: '💊',
  appointment: '🩺',
  daily: '⏰',
  other: '📌',
}

function formatDisplayTime(hhmm) {
  const [hStr, mStr] = hhmm.split(':')
  const hour = Number(hStr)
  const suffix = hour >= 12 ? 'PM' : 'AM'
  const hour12 = hour % 12 === 0 ? 12 : hour % 12
  return `${hour12}:${mStr} ${suffix}`
}

function RemindersPage() {
  const { t, i18n } = useTranslation()
  const { preferences } = useAuth()

  const [reminders, setReminders] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // New reminder form fields
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('medication')
  const [scheduledTime, setScheduledTime] = useState('08:30')
  const [recurrence, setRecurrence] = useState('daily')
  const [notes, setNotes] = useState('')

  // Filter controls
  const [activeCategory, setActiveCategory] = useState('all')
  const [showCompleted, setShowCompleted] = useState(true)

  // Feedback banners
  const [error, setError] = useState('')
  const [statusMsg, setStatusMsg] = useState('')

  const uiLang = preferences?.ui_language || i18n.language || 'en'

  const categoryLabels = {
    medication: t('catMedication'),
    appointment: t('catAppointment'),
    daily: t('catDaily'),
    other: t('catOther'),
  }

  const recurrenceLabels = {
    daily: t('recDaily'),
    weekdays: t('recWeekdays'),
    once: t('recOnce'),
  }

  useEffect(() => {
    let isMounted = true
    api
      .get('/reminders')
      .then((res) => {
        if (!isMounted) return
        setReminders(res.data || [])
      })
      .catch(() => {
        if (!isMounted) return
        setError(t('reminderError'))
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [t])

  const refreshReminders = async () => {
    const res = await api.get('/reminders')
    setReminders(res.data || [])
  }

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!title.trim() || saving) return

    setError('')
    setStatusMsg('')
    setSaving(true)

    try {
      await api.post('/reminders', {
        title: title.trim(),
        category,
        scheduled_time: scheduledTime,
        recurrence,
        notes: notes.trim() || null,
      })

      await refreshReminders()
      setTitle('')
      setNotes('')
      setStatusMsg(t('reminderSaved'))

      if (preferences?.read_aloud) {
        speakText(t('reminderSaved'), uiLang)
      }
    } catch (err) {
      const detail = err.response?.data?.detail
      setError(typeof detail === 'string' ? detail : t('reminderError'))
    } finally {
      setSaving(false)
    }
  }

  const handleToggleCompleted = async (item) => {
    setError('')
    setStatusMsg('')
    try {
      await api.patch(`/reminders/${item.id}`, {
        is_completed: !item.is_completed,
      })
      await refreshReminders()
      setStatusMsg(t('reminderUpdated'))
    } catch (err) {
      const detail = err.response?.data?.detail
      setError(typeof detail === 'string' ? detail : t('reminderError'))
    }
  }

  const handleDelete = async (reminderId) => {
    setError('')
    setStatusMsg('')
    try {
      await api.delete(`/reminders/${reminderId}`)
      setReminders((prev) => prev.filter((item) => item.id !== reminderId))
      setStatusMsg(t('reminderDeleted'))
    } catch (err) {
      const detail = err.response?.data?.detail
      setError(typeof detail === 'string' ? detail : t('reminderError'))
    }
  }

  const handleReadScheduleAloud = () => {
    const pending = reminders.filter((item) => !item.is_completed)
    if (pending.length === 0) {
      speakText(t('noPendingScheduleSpeech'), uiLang)
      return
    }
    const summary = pending
      .map(
        (item) =>
          `${formatDisplayTime(item.scheduled_time)}, ${item.title}${
            item.notes ? `, ${item.notes}` : ''
          }`,
      )
      .join('. ')
    speakText(summary, uiLang)
  }

  const visibleReminders = reminders.filter((item) => {
    if (!showCompleted && item.is_completed) return false
    if (activeCategory !== 'all' && item.category !== activeCategory) {
      return false
    }
    return true
  })

  return (
    <div className="saksham-shell min-h-screen bg-slate-950 text-white p-6">
      <header className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-4 pb-6 border-b-2 border-slate-800">
        <div>
          <h1 className="text-3xl font-bold text-violet-400">
            {t('remindersTitle')}
          </h1>
          <p className="text-lg text-slate-300">{t('remindersSubtitle')}</p>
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
        {/* One-Tap Audio Briefing */}
        <button
          type="button"
          onClick={handleReadScheduleAloud}
          className="w-full min-h-[60px] px-6 py-4 rounded-2xl bg-violet-400 hover:bg-violet-300 text-slate-950 text-xl font-bold border-2 border-violet-200 cursor-pointer focus:outline-none focus:ring-4 focus:ring-white"
        >
          🔊 {t('readScheduleAloud')}
        </button>

        {error && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-950 border-2 border-red-400 text-red-100 text-lg"
          >
            {error}
          </div>
        )}

        {statusMsg && (
          <div
            role="status"
            aria-live="polite"
            className="p-4 rounded-xl bg-emerald-950 border-2 border-emerald-400 text-emerald-100 text-lg font-semibold"
          >
            {statusMsg}
          </div>
        )}

        {/* Create Reminder Form */}
        <section className="saksham-card p-6 rounded-2xl bg-slate-900 border-2 border-slate-700 space-y-5">
          <h2 className="text-2xl font-bold text-violet-300">
            ➕ {t('addReminderTitle')}
          </h2>

          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label
                  htmlFor="reminder-title"
                  className="block text-lg font-semibold mb-2"
                >
                  {t('reminderTitleLabel')}
                </label>
                <input
                  id="reminder-title"
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t('reminderTitlePlaceholder')}
                  className="w-full min-h-[52px] px-4 rounded-xl bg-slate-800 border-2 border-slate-600 text-white text-lg focus:outline-none focus:ring-4 focus:ring-violet-400"
                />
              </div>

              <div>
                <label
                  htmlFor="reminder-time"
                  className="block text-lg font-semibold mb-2"
                >
                  {t('reminderTimeLabel')}
                </label>
                <input
                  id="reminder-time"
                  type="time"
                  required
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  className="w-full min-h-[52px] px-4 rounded-xl bg-slate-800 border-2 border-slate-600 text-white text-lg focus:outline-none focus:ring-4 focus:ring-violet-400"
                />
              </div>
            </div>

            {/* Category Selector */}
            <div className="space-y-2">
              <p className="text-lg font-semibold">
                {t('reminderCategoryLabel')}
              </p>
              <div
                role="group"
                aria-label={t('reminderCategoryLabel')}
                className="flex flex-wrap gap-2"
              >
                {Object.keys(CATEGORY_ICONS).map((catKey) => {
                  const active = category === catKey
                  return (
                    <button
                      key={catKey}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setCategory(catKey)}
                      className={`min-h-[48px] px-4 rounded-xl text-base font-bold border-2 cursor-pointer focus:outline-none focus:ring-4 focus:ring-white ${
                        active
                          ? 'bg-violet-400 text-slate-950 border-violet-200'
                          : 'bg-slate-800 text-white border-slate-600 hover:border-violet-400'
                      }`}
                    >
                      {CATEGORY_ICONS[catKey]} {categoryLabels[catKey]}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Recurrence Selector */}
            <div className="space-y-2">
              <p className="text-lg font-semibold">
                {t('reminderRecurrenceLabel')}
              </p>
              <div
                role="group"
                aria-label={t('reminderRecurrenceLabel')}
                className="flex flex-wrap gap-2"
              >
                {Object.keys(recurrenceLabels).map((recKey) => {
                  const active = recurrence === recKey
                  return (
                    <button
                      key={recKey}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setRecurrence(recKey)}
                      className={`min-h-[48px] px-4 rounded-xl text-base font-bold border-2 cursor-pointer focus:outline-none focus:ring-4 focus:ring-white ${
                        active
                          ? 'bg-sky-400 text-slate-950 border-sky-200'
                          : 'bg-slate-800 text-white border-slate-600 hover:border-sky-400'
                      }`}
                    >
                      {recurrenceLabels[recKey]}
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="reminder-notes"
                className="block text-lg font-semibold mb-2"
              >
                {t('reminderNotesLabel')}
              </label>
              <input
                id="reminder-notes"
                type="text"
                maxLength={250}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('reminderNotesPlaceholder')}
                className="w-full min-h-[52px] px-4 rounded-xl bg-slate-800 border-2 border-slate-600 text-white text-lg focus:outline-none focus:ring-4 focus:ring-violet-400"
              />
            </div>

            <button
              type="submit"
              disabled={saving || !title.trim()}
              className="min-h-[56px] px-8 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xl font-bold cursor-pointer disabled:opacity-50 focus:outline-none focus:ring-4 focus:ring-white"
            >
              {saving ? t('savingReminder') : `💾 ${t('saveReminderButton')}`}
            </button>
          </form>
        </section>

        {/* Filter Bar */}
        <section className="flex flex-wrap items-center justify-between gap-4">
          <div
            role="group"
            aria-label={t('reminderCategoryLabel')}
            className="flex flex-wrap gap-2"
          >
            <button
              type="button"
              aria-pressed={activeCategory === 'all'}
              onClick={() => setActiveCategory('all')}
              className={`min-h-[44px] px-4 rounded-xl text-base font-bold border-2 cursor-pointer focus:outline-none focus:ring-4 focus:ring-white ${
                activeCategory === 'all'
                  ? 'bg-sky-400 text-slate-950 border-sky-200'
                  : 'bg-slate-900 text-white border-slate-700 hover:border-sky-400'
              }`}
            >
              {t('catAll')}
            </button>

            {Object.keys(CATEGORY_ICONS).map((catKey) => {
              const active = activeCategory === catKey
              return (
                <button
                  key={catKey}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setActiveCategory(catKey)}
                  className={`min-h-[44px] px-4 rounded-xl text-base font-bold border-2 cursor-pointer focus:outline-none focus:ring-4 focus:ring-white ${
                    active
                      ? 'bg-sky-400 text-slate-950 border-sky-200'
                      : 'bg-slate-900 text-white border-slate-700 hover:border-sky-400'
                  }`}
                >
                  {CATEGORY_ICONS[catKey]} {categoryLabels[catKey]}
                </button>
              )
            })}
          </div>

          <label className="flex items-center gap-2 text-lg font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={showCompleted}
              onChange={(e) => setShowCompleted(e.target.checked)}
              className="w-5 h-5 accent-violet-400"
            />
            <span>{t('showCompletedLabel')}</span>
          </label>
        </section>

        {/* Reminders List */}
        <section className="space-y-4">
          {loading ? (
            <p className="text-lg text-slate-300">{t('loading')}</p>
          ) : visibleReminders.length === 0 ? (
            <p className="p-6 rounded-2xl bg-slate-900 border border-slate-700 text-lg text-slate-300">
              {t('noRemindersYet')}
            </p>
          ) : (
            visibleReminders.map((item) => (
              <article
                key={item.id}
                className={`saksham-card p-5 rounded-2xl bg-slate-900 border-2 flex flex-wrap items-center justify-between gap-4 ${
                  item.is_completed
                    ? 'border-slate-700 opacity-75'
                    : 'border-violet-400'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-3 py-1 rounded-lg bg-violet-950 border border-violet-400 text-violet-200 text-lg font-extrabold font-mono">
                      {formatDisplayTime(item.scheduled_time)}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-200 text-sm font-semibold">
                      {CATEGORY_ICONS[item.category]} {categoryLabels[item.category]}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-sky-300 text-sm font-semibold">
                      🔁 {recurrenceLabels[item.recurrence]}
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-lg text-sm font-bold ${
                        item.is_completed
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-500'
                          : 'bg-amber-950 text-amber-200 border border-amber-500'
                      }`}
                    >
                      {item.is_completed ? t('completedBadge') : t('pendingBadge')}
                    </span>
                  </div>

                  <h3
                    className={`text-2xl font-bold ${
                      item.is_completed ? 'line-through text-slate-400' : 'text-white'
                    }`}
                  >
                    {item.title}
                  </h3>

                  {item.notes && (
                    <p className="text-base text-slate-300">{item.notes}</p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      speakText(
                        `${formatDisplayTime(item.scheduled_time)}, ${item.title}${
                          item.notes ? `, ${item.notes}` : ''
                        }`,
                        uiLang,
                      )
                    }
                    className="min-h-[48px] px-4 rounded-xl bg-sky-400 text-slate-950 font-bold text-base cursor-pointer focus:outline-none focus:ring-4 focus:ring-white"
                  >
                    🔊 {t('replaySpeech')}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleCompleted(item)}
                    className={`min-h-[48px] px-4 rounded-xl font-bold text-base cursor-pointer focus:outline-none focus:ring-4 focus:ring-white ${
                      item.is_completed
                        ? 'bg-slate-800 border-2 border-amber-400 text-amber-200 hover:bg-amber-950'
                        : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                    }`}
                  >
                    {item.is_completed ? `↩️ ${t('markPending')}` : `✅ ${t('markDone')}`}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="min-h-[48px] px-4 rounded-xl bg-slate-800 border-2 border-rose-400 text-rose-200 font-semibold text-base hover:bg-rose-950 cursor-pointer focus:outline-none focus:ring-4 focus:ring-white"
                  >
                    🗑️ {t('deleteReminder')}
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
      </main>
    </div>
  )
}

export default RemindersPage