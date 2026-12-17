import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

import en from './en.json'
import hi from './hi.json'
import mr from './mr.json'

const savedLang = localStorage.getItem('saksham_lang') || 'en'

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    hi: { translation: hi },
    mr: { translation: mr },
  },
  lng: savedLang,
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false, // React already protects against XSS
  },
})

document.documentElement.lang = savedLang

// Central listener: automatically syncs localStorage and <html lang> whenever language changes
i18n.on('languageChanged', (lng) => {
  localStorage.setItem('saksham_lang', lng)
  document.documentElement.lang = lng
})

export default i18n