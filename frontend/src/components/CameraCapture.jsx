import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

function CameraCapture({ onImageSelected, disabled = false }) {
  const { t } = useTranslation()
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)
  const fileInputRef = useRef(null)

  const [cameraActive, setCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState('')

  const stopCameraTracks = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
  }

  // Attach live stream once the <video> element mounts
  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current
      videoRef.current.play().catch(() => {})
    }
  }, [cameraActive])

  // Always turn off camera hardware if user navigates away
  useEffect(() => {
    return () => {
      stopCameraTracks()
    }
  }, [])

  const handleOpenCamera = async () => {
    setCameraError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(t('cameraNotSupported'))
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      })
      streamRef.current = stream
      setCameraActive(true)
    } catch {
      setCameraError(t('cameraPermissionDenied'))
      setCameraActive(false)
    }
  }

  const handleCloseCamera = () => {
    stopCameraTracks()
    setCameraActive(false)
  }

  const handleCapture = () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || !video.videoWidth) return

    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    canvas.toBlob(
      (blob) => {
        if (!blob) return
        const capturedFile = new File([blob], 'camera-capture.jpg', {
          type: 'image/jpeg',
        })
        handleCloseCamera()
        if (onImageSelected) {
          onImageSelected(capturedFile)
        }
      },
      'image/jpeg',
      0.9,
    )
  }

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (file && onImageSelected) {
      handleCloseCamera()
      onImageSelected(file)
    }
    e.target.value = ''
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        {!cameraActive ? (
          <button
            type="button"
            disabled={disabled}
            onClick={handleOpenCamera}
            className="flex-1 min-w-[200px] min-h-[56px] px-6 py-3 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-xl font-bold border-2 border-sky-200 cursor-pointer disabled:opacity-50 focus:outline-none focus:ring-4 focus:ring-white"
          >
            📷 {t('openCamera')}
          </button>
        ) : (
          <button
            type="button"
            onClick={handleCloseCamera}
            className="flex-1 min-w-[200px] min-h-[56px] px-6 py-3 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xl font-bold border-2 border-rose-200 cursor-pointer focus:outline-none focus:ring-4 focus:ring-white"
          >
            ✖ {t('closeCamera')}
          </button>
        )}

        <button
          type="button"
          disabled={disabled}
          onClick={() => fileInputRef.current?.click()}
          className="flex-1 min-w-[200px] min-h-[56px] px-6 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xl font-bold border-2 border-slate-500 cursor-pointer disabled:opacity-50 focus:outline-none focus:ring-4 focus:ring-sky-400"
        >
          📁 {t('uploadPhoto')}
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          className="hidden"
          aria-label={t('uploadPhoto')}
        />
      </div>

      {cameraError && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-amber-950 border-2 border-amber-400 text-amber-100 text-lg"
        >
          {cameraError}
        </div>
      )}

      {cameraActive && (
        <div className="space-y-4">
          <video
            ref={videoRef}
            playsInline
            muted
            className="w-full max-h-[420px] rounded-2xl border-2 border-sky-400 bg-black object-contain"
          />
          <button
            type="button"
            onClick={handleCapture}
            className="w-full min-h-[64px] px-6 py-4 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-2xl font-bold border-2 border-emerald-200 cursor-pointer focus:outline-none focus:ring-4 focus:ring-white"
          >
            📸 {t('capturePhoto')}
          </button>
        </div>
      )}

      {/* Hidden canvas used only to convert a single video frame into a JPEG File */}
      <canvas ref={canvasRef} className="hidden" />
    </div>
  )
}

export default CameraCapture