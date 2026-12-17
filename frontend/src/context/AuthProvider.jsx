import { useEffect, useState } from 'react'
import i18n from '../i18n'
import api from '../services/api'
import { AuthContext } from './AuthContext'

function applyLanguage(langCode) {
  if (!langCode) return
  i18n.changeLanguage(langCode)
  localStorage.setItem('saksham_lang', langCode)
  document.documentElement.lang = langCode
}

function applyAccessibility(prefs) {
  const root = document.documentElement
  root.setAttribute('data-font', prefs?.font_size || 'large')
  root.setAttribute('data-btn', prefs?.button_size || 'large')
  root.setAttribute('data-contrast', prefs?.high_contrast ? 'high' : 'normal')
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [preferences, setPreferences] = useState(null)
  const [loading, setLoading] = useState(() =>
    Boolean(localStorage.getItem('saksham_token')),
  )

  // Apply font size, button size, and contrast whenever preferences change
  useEffect(() => {
    applyAccessibility(preferences)
  }, [preferences])

  useEffect(() => {
    const token = localStorage.getItem('saksham_token')
    if (!token) return

    let isMounted = true
    Promise.all([api.get('/auth/me'), api.get('/users/me/preferences')])
      .then(([userRes, prefsRes]) => {
        if (!isMounted) return
        setUser(userRes.data)
        setPreferences(prefsRes.data)
        applyLanguage(prefsRes.data.ui_language)
      })
      .catch(() => {
        if (!isMounted) return
        localStorage.removeItem('saksham_token')
        setUser(null)
        setPreferences(null)
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [])

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password })
    localStorage.setItem('saksham_token', res.data.access_token)

    const [userRes, prefsRes] = await Promise.all([
      api.get('/auth/me'),
      api.get('/users/me/preferences'),
    ])
    setUser(userRes.data)
    setPreferences(prefsRes.data)
    applyLanguage(prefsRes.data.ui_language)
  }

  const register = async (fullName, email, password) => {
    await api.post('/auth/register', {
      full_name: fullName,
      email,
      password,
    })
    await login(email, password)
    const currentLang = i18n.language
    if (['en', 'hi', 'mr'].includes(currentLang) && currentLang !== 'en') {
      await updatePreferences({ ui_language: currentLang })
    }
  }

  const updatePreferences = async (updates) => {
    const res = await api.patch('/users/me/preferences', updates)
    setPreferences(res.data)
    if (updates.ui_language) {
      applyLanguage(updates.ui_language)
    }
    return res.data
  }

  const logout = () => {
    localStorage.removeItem('saksham_token')
    setUser(null)
    setPreferences(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        preferences,
        loading,
        login,
        register,
        logout,
        updatePreferences,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}