import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import api from './services/api'
import LanguageSelector from './components/LanguageSelector'

function App() {
  const { t } = useTranslation()
  const [status, setStatus] = useState('checking')
  const [dbStatus, setDbStatus] = useState('unknown')

  useEffect(() => {
    api
      .get('/health')
      .then((res) => {
        setStatus(res.data.status)
        setDbStatus(res.data.database)
      })
      .catch(() => {
        setStatus('error')
      })
  }, [])

  return (
    <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
      <section className="max-w-lg w-full bg-slate-900 border-2 border-slate-700 rounded-2xl p-8 space-y-6">
        <div className="space-y-2">
          <h1 className="text-4xl font-bold tracking-tight text-sky-400">
            {t('appName')}
          </h1>
          <p className="text-xl text-slate-200">{t('tagline')}</p>
        </div>

        <div className="space-y-2">
          <p className="text-sm uppercase tracking-wider text-slate-400 font-semibold">
            {t('selectLanguage')}
          </p>
          <LanguageSelector />
        </div>

        <div
          role="status"
          aria-live="polite"
          className="pt-4 border-t border-slate-700 text-lg space-y-2"
        >
          <p>
            {t('backendApi')}:{' '}
            <strong
              className={status === 'ok' ? 'text-emerald-400' : 'text-amber-400'}
            >
              {status === 'checking' && t('checking')}
              {status === 'ok' && t('connected')}
              {status === 'error' && t('error')}
            </strong>
          </p>
          {status === 'ok' && (
            <p>
              {t('database')}:{' '}
              <strong className="text-emerald-400">{dbStatus}</strong>
            </p>
          )}
        </div>
      </section>
    </main>
  )
}

export default App