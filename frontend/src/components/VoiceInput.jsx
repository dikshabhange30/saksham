import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getSpeechLangCode } from '../utils/speech'

function VoiceInput({ spokenLanguage = 'en', disabled = false, onTranscript }) {
  const { t } = useTranslation()
  const recognitionRef = useRef(null)
  const [isListening, setIsListening] = useState(false)
  const [voiceError, setVoiceError] = useState('')

  const SpeechRecognition =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop()
      }
    }
  }, [])

  const handleToggleListening = () => {
    setVoiceError('')

    if (!SpeechRecognition) {
      setVoiceError(t('voiceNotSupported'))
      return
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop()
      setIsListening(false)
      return
    }

    const recognition = new SpeechRecognition()
    recognition.lang = getSpeechLangCode(spokenLanguage)
    recognition.interimResults = false
    recognition.maxAlternatives = 1

    recognition.onstart = () => {
      setIsListening(true)
    }

    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript?.trim()
      if (transcript && onTranscript) {
        onTranscript(transcript)
      }
    }

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed') {
        setVoiceError(t('micPermissionDenied'))
      }
      setIsListening(false)
    }

    recognition.onend = () => {
      setIsListening(false)
    }

    recognitionRef.current = recognition
    recognition.start()
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        disabled={disabled}
        aria-pressed={isListening}
        onClick={handleToggleListening}
        className={`w-full min-h-[68px] px-6 py-4 rounded-2xl text-xl font-bold border-2 transition cursor-pointer disabled:opacity-60 focus:outline-none focus:ring-4 focus:ring-white ${
          isListening
            ? 'bg-rose-500 text-white border-rose-200 animate-pulse'
            : 'bg-sky-400 hover:bg-sky-300 text-slate-950 border-sky-200'
        }`}
      >
        {isListening ? `🎙️ ${t('listening')}` : `🎙️ ${t('startSpeaking')}`}
      </button>

      {voiceError && (
        <p
          role="alert"
          className="p-3 rounded-xl bg-amber-950 border-2 border-amber-400 text-amber-100 text-base"
        >
          {voiceError}
        </p>
      )}
    </div>
  )
}

export default VoiceInput