import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../hooks/useAuth'
import api from '../services/api'
import { speakText, stopSpeaking } from '../utils/speech'

function formatDistance(meters) {
  if (meters < 1000) return `${meters} m`
  return `${(meters / 1000).toFixed(1)} km`
}

function cleanDialNumber(phone) {
  return phone.replace(/\s+/g, '')
}

function EmergencyPage() {
  const { t, i18n } = useTranslation()
  const { preferences } = useAuth()

  const [mode, setMode] = useState('sos') // 'sos' | 'nearby' | 'contacts'
  const [contacts, setContacts] = useState([])
  const [sosHistory, setSosHistory] = useState([])

  // GPS state
  const [coords, setCoords] = useState(null)
  const [locating, setLocating] = useState(false)
  const [gpsError, setGpsError] = useState('')

  // Two-step SOS state
  const [sosNote, setSosNote] = useState('')
  const [awaitingConfirm, setAwaitingConfirm] = useState(false)
  const [triggeringSos, setTriggeringSos] = useState(false)
  const [sosResult, setSosResult] = useState(null)

  // Nearby Help state
  const [placeType, setPlaceType] = useState('hospital')
  const [nearbyResult, setNearbyResult] = useState(null)
  const [searchingNearby, setSearchingNearby] = useState(false)

  // Trusted Contact form state
  const [contactName, setContactName] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [contactRelation, setContactRelation] = useState('')
  const [contactPrimary, setContactPrimary] = useState(false)
  const [savingContact, setSavingContact] = useState(false)

  // Feedback banners
  const [error, setError] = useState('')
  const [statusMsg, setStatusMsg] = useState('')

  const uiLang = preferences?.ui_language || i18n.language || 'en'

  const helplines = [
    { number: '112', label: t('helpline112') },
    { number: '108', label: t('helpline108') },
    { number: '100', label: t('helpline100') },
  ]

  useEffect(() => {
    let isMounted = true
    Promise.all([
      api.get('/emergency/contacts'),
      api.get('/emergency/sos/history'),
    ])
      .then(([contactsRes, historyRes]) => {
        if (!isMounted) return
        setContacts(contactsRes.data || [])
        setSosHistory(historyRes.data || [])
      })
      .catch(() => {
        // Non-blocking: helplines and SOS still stay accessible
      })

    return () => {
      isMounted = false
    }
  }, [])

  const requestCurrentLocation = () =>
    new Promise((resolve) => {
      setGpsError('')
      if (!navigator.geolocation) {
        setGpsError(t('locationNotSupported'))
        resolve(null)
        return
      }
      setLocating(true)
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const nextCoords = {
            lat: Number(position.coords.latitude.toFixed(6)),
            lng: Number(position.coords.longitude.toFixed(6)),
          }
          setCoords(nextCoords)
          setLocating(false)
          resolve(nextCoords)
        },
        () => {
          setGpsError(t('locationDenied'))
          setLocating(false)
          resolve(null)
        },
        { enableHighAccuracy: true, timeout: 8000 },
      )
    })

  const handleConfirmSos = async () => {
    if (triggeringSos) return
    setError('')
    setStatusMsg('')
    setTriggeringSos(true)

    try {
      const payload = {
        confirmed: true,
        latitude: coords?.lat ?? null,
        longitude: coords?.lng ?? null,
        note: sosNote.trim() || null,
      }
      const res = await api.post('/emergency/sos', payload)
      const data = res.data
      setSosResult(data)
      setAwaitingConfirm(false)
      setSosNote('')

      // Refresh SOS history log
      const historyRes = await api.get('/emergency/sos/history')
      setSosHistory(historyRes.data || [])

      speakText(data.delivery_note, data.language || uiLang)
    } catch (err) {
      const detail = err.response?.data?.detail
      setError(typeof detail === 'string' ? detail : t('emergencyError'))
    } finally {
      setTriggeringSos(false)
    }
  }

  const handleSearchNearby = async (selectedType = placeType) => {
    setError('')
    setSearchingNearby(true)

    try {
      const activeCoords = coords || (await requestCurrentLocation())
      if (!activeCoords) {
        setSearchingNearby(false)
        return
      }

      const res = await api.get('/emergency/nearby', {
        params: {
          lat: activeCoords.lat,
          lng: activeCoords.lng,
          place_type: selectedType,
          radius_m: 3000,
        },
      })
      setNearbyResult(res.data)
    } catch (err) {
      const detail = err.response?.data?.detail
      setError(typeof detail === 'string' ? detail : t('emergencyError'))
    } finally {
      setSearchingNearby(false)
    }
  }

  const handleAddContact = async (e) => {
    e.preventDefault()
    if (savingContact) return
    setError('')
    setStatusMsg('')
    setSavingContact(true)

    try {
      await api.post('/emergency/contacts', {
        name: contactName,
        phone: contactPhone,
        relationship_label: contactRelation.trim() || null,
        is_primary: contactPrimary,
      })

      const contactsRes = await api.get('/emergency/contacts')
      setContacts(contactsRes.data || [])
      setContactName('')
      setContactPhone('')
      setContactRelation('')
      setContactPrimary(false)
      setStatusMsg(t('contactSaved'))
    } catch (err) {
      const detail = err.response?.data?.detail
      setError(typeof detail === 'string' ? detail : t('emergencyError'))
    } finally {
      setSavingContact(false)
    }
  }

  const handleDeleteContact = async (contactId) => {
    setError('')
    setStatusMsg('')
    try {
      await api.delete(`/emergency/contacts/${contactId}`)
      setContacts((prev) => prev.filter((item) => item.id !== contactId))
      setStatusMsg(t('contactRemoved'))
    } catch (err) {
      const detail = err.response?.data?.detail
      setError(typeof detail === 'string' ? detail : t('emergencyError'))
    }
  }

  return (
    <div className="saksham-shell min-h-screen bg-slate-950 text-white p-6">
      <header className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-4 pb-6 border-b-2 border-slate-800">
        <div>
          <h1 className="text-3xl font-bold text-rose-400">
            {t('emergencyTitle')}
          </h1>
          <p className="text-lg text-slate-300">{t('emergencySubtitle')}</p>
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
            to="/settings"
            className="inline-flex items-center min-h-[48px] px-4 rounded-xl bg-slate-800 border-2 border-slate-500 text-slate-100 text-lg font-semibold hover:border-sky-400 focus:outline-none focus:ring-4 focus:ring-white"
          >
            ⚙️ {t('settingsButton')}
          </Link>
          <Link
            to="/dashboard"
            className="inline-flex items-center min-h-[48px] px-5 rounded-xl bg-slate-800 border-2 border-sky-400 text-sky-200 text-lg font-semibold hover:bg-sky-950 focus:outline-none focus:ring-4 focus:ring-white"
          >
            ← {t('backToDashboard')}
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto pt-6 space-y-6">
        {/* Always-Visible India Emergency Helplines */}
        <section className="saksham-card p-5 rounded-2xl bg-slate-900 border-2 border-rose-500 space-y-3">
          <h2 className="text-xl font-bold text-rose-300">
            📞 {t('helplinesTitle')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {helplines.map((line) => (
              <a
                key={line.number}
                href={`tel:${line.number}`}
                className="min-h-[56px] px-4 py-3 rounded-xl bg-rose-950/70 hover:bg-rose-900 border-2 border-rose-400 text-white flex items-center justify-between gap-2 font-bold text-lg focus:outline-none focus:ring-4 focus:ring-white"
              >
                <span>{line.label}</span>
                <span className="text-2xl text-rose-200">{line.number}</span>
              </a>
            ))}
          </div>
        </section>

        {/* Accessible 3-Mode Switcher */}
        <div
          role="group"
          aria-label={t('emergencyTitle')}
          className="grid grid-cols-1 sm:grid-cols-3 gap-4"
        >
          <button
            type="button"
            aria-pressed={mode === 'sos'}
            onClick={() => {
              setMode('sos')
              setError('')
              setStatusMsg('')
            }}
            className={`min-h-[60px] px-5 py-4 rounded-2xl text-xl font-bold border-2 transition cursor-pointer focus:outline-none focus:ring-4 focus:ring-white ${
              mode === 'sos'
                ? 'bg-rose-500 text-white border-rose-200'
                : 'bg-slate-900 text-white border-slate-700 hover:border-rose-400'
            }`}
          >
            🚨 {t('modeSOS')}
          </button>

          <button
            type="button"
            aria-pressed={mode === 'nearby'}
            onClick={() => {
              setMode('nearby')
              setError('')
              setStatusMsg('')
            }}
            className={`min-h-[60px] px-5 py-4 rounded-2xl text-xl font-bold border-2 transition cursor-pointer focus:outline-none focus:ring-4 focus:ring-white ${
              mode === 'nearby'
                ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                : 'bg-slate-900 text-white border-slate-700 hover:border-emerald-400'
            }`}
          >
            🏥 {t('modeNearby')}
          </button>

          <button
            type="button"
            aria-pressed={mode === 'contacts'}
            onClick={() => {
              setMode('contacts')
              setError('')
              setStatusMsg('')
            }}
            className={`min-h-[60px] px-5 py-4 rounded-2xl text-xl font-bold border-2 transition cursor-pointer focus:outline-none focus:ring-4 focus:ring-white ${
              mode === 'contacts'
                ? 'bg-sky-400 text-slate-950 border-sky-200'
                : 'bg-slate-900 text-white border-slate-700 hover:border-sky-400'
            }`}
          >
            👥 {t('modeContacts')} ({contacts.length})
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

        {statusMsg && (
          <div
            role="status"
            aria-live="polite"
            className="p-4 rounded-xl bg-emerald-950 border-2 border-emerald-400 text-emerald-100 text-lg font-semibold"
          >
            {statusMsg}
          </div>
        )}

        {/* MODE 1: Two-Step Confirmed Emergency SOS */}
        {mode === 'sos' && (
          <div className="space-y-6">
            <section className="saksham-card p-6 rounded-2xl bg-slate-900 border-2 border-slate-700 space-y-5">
              {/* Optional GPS Attachment */}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={locating}
                  onClick={requestCurrentLocation}
                  className="min-h-[52px] px-5 rounded-xl bg-slate-800 border-2 border-sky-400 text-sky-200 text-lg font-semibold hover:bg-sky-950 cursor-pointer disabled:opacity-50 focus:outline-none focus:ring-4 focus:ring-white"
                >
                  📍 {locating ? t('locating') : t('detectLocation')}
                </button>
                {coords && (
                  <span className="px-3 py-1.5 rounded-lg bg-emerald-950 border border-emerald-400 text-emerald-200 text-base font-mono">
                    ✅ {t('locationReady')}: {coords.lat}, {coords.lng}
                  </span>
                )}
              </div>

              {gpsError && (
                <p
                  role="alert"
                  className="p-3 rounded-xl bg-amber-950 border border-amber-400 text-amber-100 text-base"
                >
                  ⚠️ {gpsError}
                </p>
              )}

              <div>
                <label
                  htmlFor="sos-note-input"
                  className="block text-lg font-semibold mb-2"
                >
                  {t('sosNoteLabel')}
                </label>
                <input
                  id="sos-note-input"
                  type="text"
                  maxLength={250}
                  value={sosNote}
                  onChange={(e) => setSosNote(e.target.value)}
                  placeholder={t('sosNotePlaceholder')}
                  className="w-full min-h-[56px] px-4 rounded-xl bg-slate-800 border-2 border-slate-600 text-white text-lg focus:outline-none focus:ring-4 focus:ring-rose-400"
                />
              </div>

              {/* Step 1 vs Step 2 Confirmation Gate */}
              {!awaitingConfirm ? (
                <button
                  type="button"
                  onClick={() => setAwaitingConfirm(true)}
                  className="w-full min-h-[72px] px-6 py-4 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-2xl font-extrabold border-2 border-rose-200 cursor-pointer focus:outline-none focus:ring-4 focus:ring-white"
                >
                  🚨 {t('sosActivateButton')}
                </button>
              ) : (
                <div
                  role="alertdialog"
                  aria-labelledby="sos-confirm-heading"
                  className="p-6 rounded-2xl bg-rose-950 border-2 border-rose-300 space-y-4"
                >
                  <h2
                    id="sos-confirm-heading"
                    className="text-2xl font-extrabold text-white"
                  >
                    ⚠️ {t('sosConfirmTitle')}
                  </h2>
                  <p className="text-lg text-rose-100">{t('sosConfirmDesc')}</p>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      disabled={triggeringSos}
                      onClick={handleConfirmSos}
                      className="flex-1 min-w-[200px] min-h-[60px] px-6 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xl font-bold border-2 border-white cursor-pointer disabled:opacity-60 focus:outline-none focus:ring-4 focus:ring-white"
                    >
                      {triggeringSos
                        ? t('sosTriggering')
                        : `✅ ${t('sosConfirmButton')}`}
                    </button>
                    <button
                      type="button"
                      disabled={triggeringSos}
                      onClick={() => setAwaitingConfirm(false)}
                      className="min-h-[60px] px-6 rounded-xl bg-slate-900 border-2 border-slate-400 text-white text-xl font-semibold hover:bg-slate-800 cursor-pointer focus:outline-none focus:ring-4 focus:ring-white"
                    >
                      {t('sosCancelButton')}
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Triggered SOS Result Panel */}
            {sosResult && (
              <section
                role="status"
                aria-live="polite"
                className="saksham-card p-6 rounded-2xl bg-slate-900 border-2 border-rose-400 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-2xl font-bold text-rose-300">
                    🚨 {t('sosActiveTitle')} (#{sosResult.alert_id})
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      speakText(
                        sosResult.delivery_note,
                        sosResult.language || uiLang,
                      )
                    }
                    className="min-h-[44px] px-4 rounded-xl bg-sky-400 text-slate-950 font-bold cursor-pointer focus:outline-none focus:ring-4 focus:ring-white"
                  >
                    🔊 {t('replaySpeech')}
                  </button>
                </div>

                <p className="text-lg text-emerald-200 font-semibold">
                  {sosResult.delivery_note}
                </p>

                <div className="p-4 rounded-xl bg-slate-950 border border-slate-700 text-lg text-white">
                  {sosResult.message_preview}
                </div>

                {sosResult.maps_link && (
                  <a
                    href={sosResult.maps_link}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center min-h-[52px] px-5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-lg font-bold focus:outline-none focus:ring-4 focus:ring-white"
                  >
                    🗺️ {t('sosOpenMap')}
                  </a>
                )}

                {sosResult.contacts?.length > 0 && (
                  <div className="space-y-3 pt-2">
                    {sosResult.contacts.map((contact) => (
                      <div
                        key={contact.id}
                        className="p-4 rounded-xl bg-slate-950 border-2 border-slate-700 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-xl font-bold text-white">
                            {contact.name}
                          </p>
                          <p className="text-base text-slate-300">
                            {contact.phone}
                            {contact.relationship_label
                              ? ` • ${contact.relationship_label}`
                              : ''}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <a
                            href={`tel:${cleanDialNumber(contact.phone)}`}
                            className="inline-flex items-center min-h-[48px] px-5 rounded-xl bg-emerald-400 text-slate-950 font-bold text-base focus:outline-none focus:ring-4 focus:ring-white"
                          >
                            📞 {t('sosCallContact')}
                          </a>
                          <a
                            href={`sms:${cleanDialNumber(contact.phone)}?body=${encodeURIComponent(sosResult.message_preview)}`}
                            className="inline-flex items-center min-h-[48px] px-5 rounded-xl bg-sky-400 text-slate-950 font-bold text-base focus:outline-none focus:ring-4 focus:ring-white"
                          >
                            💬 {t('sosSmsContact')}
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Recent SOS History */}
            <section className="saksham-card p-6 rounded-2xl bg-slate-900 border-2 border-slate-700 space-y-4">
              <h2 className="text-xl font-bold text-slate-200">
                🕒 {t('sosHistoryTitle')}
              </h2>
              {sosHistory.length === 0 ? (
                <p className="text-base text-slate-400">{t('sosNoHistory')}</p>
              ) : (
                <div className="space-y-3">
                  {sosHistory.map((log) => (
                    <div
                      key={log.id}
                      className="p-4 rounded-xl bg-slate-950 border border-slate-700 space-y-1"
                    >
                      <p className="text-sm text-slate-400 font-mono">
                        #{log.id} • {new Date(log.created_at).toLocaleString()}
                      </p>
                      <p className="text-base text-white">{log.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* MODE 2: Nearby Accessible Help (Hospitals / Pharmacies / Police) */}
        {mode === 'nearby' && (
          <section className="saksham-card p-6 rounded-2xl bg-slate-900 border-2 border-emerald-400 space-y-5">
            <div
              role="group"
              aria-label={t('modeNearby')}
              className="flex flex-wrap gap-3"
            >
              {[
                { key: 'hospital', label: `🏥 ${t('nearbyHospital')}` },
                { key: 'pharmacy', label: `💊 ${t('nearbyPharmacy')}` },
                { key: 'police', label: `🚓 ${t('nearbyPolice')}` },
              ].map((opt) => {
                const active = placeType === opt.key
                return (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPlaceType(opt.key)}
                    className={`min-h-[52px] px-5 rounded-xl text-lg font-bold border-2 cursor-pointer focus:outline-none focus:ring-4 focus:ring-white ${
                      active
                        ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                        : 'bg-slate-800 text-white border-slate-600 hover:border-emerald-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>

            <button
              type="button"
              disabled={searchingNearby || locating}
              onClick={() => handleSearchNearby(placeType)}
              className="w-full min-h-[60px] px-6 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xl font-bold border-2 border-emerald-200 cursor-pointer disabled:opacity-60 focus:outline-none focus:ring-4 focus:ring-white"
            >
              📍 {searchingNearby || locating
                ? t('searchingNearby')
                : t('searchNearbyButton')}
            </button>

            {gpsError && (
              <p
                role="alert"
                className="p-4 rounded-xl bg-amber-950 border-2 border-amber-400 text-amber-100 text-lg"
              >
                ⚠️ {gpsError}
              </p>
            )}

            {!nearbyResult ? (
              <p className="text-lg text-slate-300">{t('nearbyNoResults')}</p>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-lg text-slate-200">{nearbyResult.note}</p>
                  <span className="px-3 py-1 rounded-lg bg-slate-800 text-slate-300 text-sm font-mono">
                    {nearbyResult.source}
                  </span>
                </div>

                {nearbyResult.places?.length > 0 && (
                  <div className="space-y-3">
                    {nearbyResult.places.map((place, idx) => (
                      <article
                        key={`${place.name}-${idx}`}
                        className="p-5 rounded-2xl bg-slate-950 border-2 border-slate-700 flex flex-wrap items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <h3 className="text-xl font-bold text-white">
                            {place.name}
                          </h3>
                          <p className="text-base text-emerald-300 font-semibold">
                            📏 {formatDistance(place.distance_meters)}
                          </p>
                          <p className="text-base text-slate-300">
                            {place.address}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {place.phone && (
                            <a
                              href={`tel:${cleanDialNumber(place.phone)}`}
                              className="inline-flex items-center min-h-[48px] px-4 rounded-xl bg-emerald-400 text-slate-950 font-bold text-base focus:outline-none focus:ring-4 focus:ring-white"
                            >
                              📞 {t('sosCallContact')}
                            </a>
                          )}
                          <a
                            href={place.maps_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center min-h-[48px] px-5 rounded-xl bg-sky-400 text-slate-950 font-bold text-base focus:outline-none focus:ring-4 focus:ring-white"
                          >
                            🗺️ {t('nearbyDirections')}
                          </a>
                        </div>
                      </article>
                    ))}
                  </div>
                )}

                {nearbyResult.fallback_maps_url && (
                  <a
                    href={nearbyResult.fallback_maps_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center min-h-[52px] px-6 rounded-xl bg-slate-800 border-2 border-sky-400 text-sky-200 text-lg font-bold hover:bg-sky-950 focus:outline-none focus:ring-4 focus:ring-white"
                  >
                    🗺️ {t('nearbyOpenMapsFallback')}
                  </a>
                )}
              </div>
            )}
          </section>
        )}

        {/* MODE 3: Trusted Emergency Contacts CRUD */}
        {mode === 'contacts' && (
          <div className="space-y-6">
            <section className="saksham-card p-6 rounded-2xl bg-slate-900 border-2 border-sky-400 space-y-5">
              <h2 className="text-2xl font-bold text-sky-300">
                {t('contactsTitle')}
              </h2>

              <form onSubmit={handleAddContact} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="contact-name"
                      className="block text-lg font-semibold mb-2"
                    >
                      {t('contactNameLabel')}
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      minLength={2}
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      className="w-full min-h-[52px] px-4 rounded-xl bg-slate-800 border-2 border-slate-600 text-white text-lg focus:outline-none focus:ring-4 focus:ring-sky-400"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="contact-phone"
                      className="block text-lg font-semibold mb-2"
                    >
                      {t('contactPhoneLabel')}
                    </label>
                    <input
                      id="contact-phone"
                      type="tel"
                      required
                      minLength={7}
                      placeholder="+91 9876543210"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      className="w-full min-h-[52px] px-4 rounded-xl bg-slate-800 border-2 border-slate-600 text-white text-lg focus:outline-none focus:ring-4 focus:ring-sky-400"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="contact-relation"
                    className="block text-lg font-semibold mb-2"
                  >
                    {t('contactRelationLabel')}
                  </label>
                  <input
                    id="contact-relation"
                    type="text"
                    value={contactRelation}
                    onChange={(e) => setContactRelation(e.target.value)}
                    placeholder={t('contactRelationPlaceholder')}
                    className="w-full min-h-[52px] px-4 rounded-xl bg-slate-800 border-2 border-slate-600 text-white text-lg focus:outline-none focus:ring-4 focus:ring-sky-400"
                  />
                </div>

                <label className="flex items-center gap-3 text-lg font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={contactPrimary}
                    onChange={(e) => setContactPrimary(e.target.checked)}
                    className="w-6 h-6 accent-sky-400"
                  />
                  <span>{t('contactPrimaryLabel')}</span>
                </label>

                <button
                  type="submit"
                  disabled={savingContact || contacts.length >= 5}
                  className="min-h-[56px] px-8 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-xl font-bold cursor-pointer disabled:opacity-50 focus:outline-none focus:ring-4 focus:ring-white"
                >
                  {savingContact
                    ? t('savingContact')
                    : `➕ ${t('addContactButton')}`}
                </button>
              </form>
            </section>

            <section className="space-y-3">
              {contacts.length === 0 ? (
                <p className="p-6 rounded-2xl bg-slate-900 border border-slate-700 text-lg text-slate-300">
                  {t('noContactsYet')}
                </p>
              ) : (
                contacts.map((contact) => (
                  <article
                    key={contact.id}
                    className="saksham-card p-5 rounded-2xl bg-slate-900 border-2 border-slate-700 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-xl font-bold text-white">
                          {contact.name}
                        </h3>
                        {contact.is_primary && (
                          <span className="px-2.5 py-0.5 rounded-lg bg-emerald-950 border border-emerald-400 text-emerald-200 text-sm font-bold">
                            ⭐ {t('primaryBadge')}
                          </span>
                        )}
                      </div>
                      <p className="text-lg text-slate-300">
                        {contact.phone}
                        {contact.relationship_label
                          ? ` • ${contact.relationship_label}`
                          : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <a
                        href={`tel:${cleanDialNumber(contact.phone)}`}
                        className="inline-flex items-center min-h-[48px] px-4 rounded-xl bg-emerald-400 text-slate-950 font-bold text-base focus:outline-none focus:ring-4 focus:ring-white"
                      >
                        📞 {t('sosCallContact')}
                      </a>
                      <button
                        type="button"
                        onClick={() => handleDeleteContact(contact.id)}
                        className="min-h-[48px] px-4 rounded-xl bg-slate-800 border-2 border-rose-400 text-rose-200 font-semibold text-base hover:bg-rose-950 cursor-pointer focus:outline-none focus:ring-4 focus:ring-white"
                      >
                        🗑️ {t('removeContact')}
                      </button>
                    </div>
                  </article>
                ))
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  )
}

export default EmergencyPage