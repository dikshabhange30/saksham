import { useEffect, useState } from 'react'
import axios from 'axios'

function App() {
  const [status, setStatus] = useState('checking')
  const [dbStatus, setDbStatus] = useState('unknown')

  useEffect(() => {
    axios
      .get('http://127.0.0.1:8000/api/v1/health')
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
      <section className="max-w-lg w-full bg-slate-900 border-2 border-slate-700 rounded-2xl p-8 space-y-4">
        <h1 className="text-4xl font-bold tracking-tight text-sky-400">
          SAKSHAM
        </h1>
        <p className="text-xl text-slate-200">
          Together Towards Independence
        </p>

        <div
          role="status"
          aria-live="polite"
          className="pt-4 border-t border-slate-700 text-lg space-y-2"
        >
          <p>
            Backend API:{' '}
            <strong
              className={status === 'ok' ? 'text-emerald-400' : 'text-amber-400'}
            >
              {status === 'checking' && 'Checking...'}
              {status === 'ok' && 'Connected'}
              {status === 'error' && 'Not reachable (is FastAPI running?)'}
            </strong>
          </p>
          {status === 'ok' && (
            <p>
              PostgreSQL Database:{' '}
              <strong className="text-emerald-400">{dbStatus}</strong>
            </p>
          )}
        </div>
      </section>
    </main>
  )
}

export default App