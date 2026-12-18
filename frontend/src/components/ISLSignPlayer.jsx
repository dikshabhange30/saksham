import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

function ISLSignPlayer({ result }) {
  const { t } = useTranslation()
  const [activeIndex, setActiveIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [stepDelayMs, setStepDelayMs] = useState(1800) // 1800ms normal, 2800ms slow

  const steps = result?.steps || []
  const currentStep = steps[activeIndex]

  useEffect(() => {
    if (!isPlaying || steps.length === 0) return

    const timer = setTimeout(() => {
      if (activeIndex < steps.length - 1) {
        setActiveIndex((prev) => prev + 1)
      } else {
        setIsPlaying(false)
      }
    }, stepDelayMs)

    return () => clearTimeout(timer)
  }, [isPlaying, activeIndex, steps.length, stepDelayMs])

  if (!result) return null

  const handleTogglePlay = () => {
    if (steps.length === 0) return
    if (!isPlaying && activeIndex >= steps.length - 1) {
      setActiveIndex(0)
      setIsPlaying(true)
      return
    }
    setIsPlaying((prev) => !prev)
  }

  const handleStepSelect = (idx) => {
    setIsPlaying(false)
    setActiveIndex(idx)
  }

  return (
    <section
      role="status"
      aria-live="polite"
      className="saksham-card p-6 rounded-2xl bg-slate-900 border-2 border-amber-400 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl font-bold text-amber-300">
          {t('islPlayerTitle')}
        </h2>
        <span className="px-3 py-1 rounded-lg bg-slate-800 text-slate-300 text-sm font-mono">
          {t('islCoverage')}: {result.lexicon_coverage_percent}% • {result.engine}
        </span>
      </div>

      {/* SOV Gloss Strip */}
      {result.isl_gloss?.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-slate-950 border border-slate-700">
          {result.isl_gloss.map((gloss, idx) => (
            <span
              key={`${gloss}-${idx}`}
              className="px-3 py-1 rounded-lg bg-slate-800 text-amber-200 font-mono text-base font-bold"
            >
              {gloss}
            </span>
          ))}
        </div>
      )}

      {/* Spotlight Card for Active Sign */}
      {currentStep ? (
        <div className="p-6 rounded-2xl bg-slate-950 border-2 border-amber-400 text-center space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="px-3 py-1 rounded-lg bg-slate-800 text-slate-200 font-semibold">
              {t('islStepOf', { current: activeIndex + 1, total: steps.length })}
            </span>
            <span
              className={`px-3 py-1 rounded-lg font-semibold ${
                currentStep.sign_type === 'lexicon'
                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-500'
                  : 'bg-sky-950 text-sky-300 border border-sky-500'
              }`}
            >
              {currentStep.sign_type === 'lexicon'
                ? t('islVerifiedBadge')
                : t('islFingerspellBadge')}
            </span>
          </div>

          <div className="text-7xl py-2" aria-hidden="true">
            {currentStep.icon}
          </div>

          <p className="text-3xl font-extrabold text-white">
            {currentStep.display_label}
          </p>
          <p className="text-base font-mono text-amber-300">
            GLOSS: {currentStep.gloss}
          </p>
          <p className="text-xl text-slate-200 max-w-2xl mx-auto pt-2">
            {currentStep.hand_cue}
          </p>
        </div>
      ) : (
        <p className="text-lg text-amber-200">{result.note}</p>
      )}

      {/* Playback & Speed Controls */}
      {steps.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="min-h-[52px] px-6 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-lg font-bold cursor-pointer focus:outline-none focus:ring-4 focus:ring-white"
            >
              {isPlaying ? `⏸️ ${t('islPause')}` : `▶️ ${t('islPlay')}`}
            </button>

            <button
              type="button"
              disabled={activeIndex === 0}
              onClick={() => handleStepSelect(Math.max(0, activeIndex - 1))}
              className="min-h-[52px] px-5 rounded-xl bg-slate-800 border-2 border-slate-500 text-white text-lg font-semibold hover:border-amber-400 cursor-pointer disabled:opacity-40 focus:outline-none focus:ring-4 focus:ring-sky-400"
            >
              ← {t('islPrev')}
            </button>

            <button
              type="button"
              disabled={activeIndex >= steps.length - 1}
              onClick={() =>
                handleStepSelect(Math.min(steps.length - 1, activeIndex + 1))
              }
              className="min-h-[52px] px-5 rounded-xl bg-slate-800 border-2 border-slate-500 text-white text-lg font-semibold hover:border-amber-400 cursor-pointer disabled:opacity-40 focus:outline-none focus:ring-4 focus:ring-sky-400"
            >
              {t('islNext')} →
            </button>

            <button
              type="button"
              aria-pressed={stepDelayMs === 2800}
              onClick={() =>
                setStepDelayMs((prev) => (prev === 1800 ? 2800 : 1800))
              }
              className="min-h-[52px] px-5 rounded-xl bg-slate-800 border-2 border-sky-400 text-sky-200 text-lg font-semibold hover:bg-sky-950 cursor-pointer focus:outline-none focus:ring-4 focus:ring-white"
            >
              ⏱️ {stepDelayMs === 2800 ? t('islSpeedSlow') : t('islSpeedNormal')}
            </button>
          </div>

          {/* Clickable Step Timeline */}
          <div className="flex flex-wrap gap-2">
            {steps.map((step, idx) => {
              const isCurrent = idx === activeIndex
              return (
                <button
                  key={`${step.gloss}-${idx}`}
                  type="button"
                  aria-pressed={isCurrent}
                  onClick={() => handleStepSelect(idx)}
                  className={`min-h-[44px] px-4 py-1.5 rounded-xl text-base font-semibold border-2 cursor-pointer focus:outline-none focus:ring-4 focus:ring-white ${
                    isCurrent
                      ? 'bg-amber-400 text-slate-950 border-amber-200'
                      : 'bg-slate-800 text-slate-200 border-slate-600 hover:border-amber-400'
                  }`}
                >
                  {step.icon} {step.display_label}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {result.note && (
        <p className="p-3 rounded-xl bg-slate-950 border border-slate-700 text-base text-slate-300">
          ℹ️ {result.note}
        </p>
      )}
    </section>
  )
}

export default ISLSignPlayer