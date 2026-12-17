const SPEECH_LANG_MAP = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
}

export function speakText(text, langCode = 'en') {
  if (!('speechSynthesis' in window) || !text) return
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = SPEECH_LANG_MAP[langCode] || 'en-IN'
  utterance.rate = 0.95
  window.speechSynthesis.speak(utterance)
}