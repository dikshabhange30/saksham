import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../hooks/useAuth'
import LanguageSelector from '../components/LanguageSelector'

function RegisterPage() {
  const { t } = useTranslation()
  const { register } = useAuth()
  const navigate = useNavigate()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      await register(fullName, email, password)
      navigate('/dashboard')
    } catch (err) {
      const detail = err.response?.data?.detail
      setError(typeof detail === 'string' ? detail : t('authErrorFallback'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
      <section className="max-w-lg w-full bg-slate-900 border-2 border-slate-700 rounded-2xl p-8 space-y-6">
        <div className="space-y-2">
          <h1 className="text-4xl font-bold text-sky-400">{t('appName')}</h1>
          <p className="text-xl text-slate-200">{t('registerTitle')}</p>
        </div>

        <LanguageSelector />

        {error && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-950 border-2 border-red-400 text-red-100 text-lg"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="reg-name" className="block text-lg font-semibold mb-2">
              {t('fullName')}
            </label>
            <input
              id="reg-name"
              type="text"
              required
              minLength={2}
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full min-h-[52px] px-4 rounded-xl bg-slate-800 border-2 border-slate-600 text-white text-lg focus:outline-none focus:ring-4 focus:ring-sky-400"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-lg font-semibold mb-2">
              {t('email')}
            </label>
            <input
              id="reg-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full min-h-[52px] px-4 rounded-xl bg-slate-800 border-2 border-slate-600 text-white text-lg focus:outline-none focus:ring-4 focus:ring-sky-400"
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-lg font-semibold mb-2">
              {t('password')}
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full min-h-[52px] px-4 rounded-xl bg-slate-800 border-2 border-slate-600 text-white text-lg focus:outline-none focus:ring-4 focus:ring-sky-400"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[56px] rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-xl font-bold transition cursor-pointer disabled:opacity-60 focus:outline-none focus:ring-4 focus:ring-white"
          >
            {submitting ? t('creatingAccount') : t('registerButton')}
          </button>
        </form>

        <p className="text-lg text-slate-300">
          {t('haveAccount')}{' '}
          <Link
            to="/login"
            className="text-sky-400 underline font-semibold focus:outline-none focus:ring-4 focus:ring-sky-400 rounded"
          >
            {t('loginButton')}
          </Link>
        </p>
      </section>
    </main>
  )
}

export default RegisterPage