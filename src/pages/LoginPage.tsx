import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { Button, Input } from '../components/ui'

export default function LoginPage() {
  const { login, loading } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    try {
      await login(username, password)
      navigate('/')
    } catch (err: unknown) {
      setError((err as Error).message ?? 'Login failed')
    }
  }

  return (
    <div className="min-h-screen bg-bg-base flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background grid */}
      <div className="absolute inset-0 opacity-[0.03]"
        style={{ backgroundImage: 'linear-gradient(#00D4FF 1px, transparent 1px), linear-gradient(90deg, #00D4FF 1px, transparent 1px)', backgroundSize: '40px 40px' }} />

      {/* Glow orbs */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 rounded-full bg-cyan/5 blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-64 h-64 rounded-full bg-cyan/3 blur-3xl pointer-events-none" />

      <div className="relative w-full max-w-sm animate-slide-up">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-cyan/10 border border-cyan/20 shadow-glow mb-4">
            <svg className="w-7 h-7 text-cyan" viewBox="0 0 24 24" fill="none">
              <path d="M2 12 Q5 6 8 12 Q11 18 14 12 Q17 6 20 12 Q23 18 22 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <h1 className="text-2xl font-semibold text-text-primary tracking-tight">SeismicFlow</h1>
          <p className="text-sm text-text-muted font-mono mt-1">Real-time seismic monitoring</p>
        </div>

        {/* Form */}
        <div className="rounded-2xl border border-bg-border bg-bg-surface p-6 shadow-panel">
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Input
              label="Username"
              placeholder="acme-admin"
              value={username}
              onChange={e => setUsername(e.target.value)}
              autoFocus
              required
            />
            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />

            {error && (
              <div className="rounded-lg border border-red/20 bg-red/5 px-3 py-2 text-sm text-red font-mono">
                {error}
              </div>
            )}

            <Button type="submit" loading={loading} className="mt-1 w-full">
              Sign in
            </Button>
          </form>

          <div className="mt-4 pt-4 border-t border-bg-border">
            <p className="text-xs text-text-muted font-mono text-center">
              v1.0 · Multi-tenant seismic platform
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
