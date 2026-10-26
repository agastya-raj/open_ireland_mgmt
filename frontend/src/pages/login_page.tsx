import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../stores/auth_store'
import * as authApi from '../api/endpoints/auth'

type Mode = 'login' | 'register'

export default function LoginPage() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const login = useAuthStore((s) => s.login)

  const [mode, set_mode] = useState<Mode>('login')
  const [username, set_username] = useState('')
  const [email, set_email] = useState('')
  const [password, set_password] = useState('')
  const [admin_secret, set_admin_secret] = useState('')
  const [show_admin, set_show_admin] = useState(false)
  const [error, set_error] = useState('')
  const [success, set_success] = useState('')
  const [submitting, set_submitting] = useState(false)

  useEffect(() => {
    if (user) navigate('/scheduler', { replace: true })
  }, [user, navigate])

  const handle_login = async (e: React.FormEvent) => {
    e.preventDefault()
    set_error('')
    set_submitting(true)
    try {
      await login(username.trim(), password)
      navigate('/scheduler', { replace: true })
    } catch (err) {
      set_error(err instanceof Error ? err.message : 'Login failed')
    } finally {
      set_submitting(false)
    }
  }

  const handle_register = async (e: React.FormEvent) => {
    e.preventDefault()
    set_error('')
    set_success('')
    set_submitting(true)
    try {
      await authApi.register({
        username: username.trim(),
        email: email.trim(),
        password,
        ...(admin_secret.trim() ? { admin_secret: admin_secret.trim() } : {}),
      })
      set_success('Account created! You can now log in.')
      set_mode('login')
      set_password('')
      set_email('')
      set_admin_secret('')
    } catch (err) {
      set_error(err instanceof Error ? err.message : 'Registration failed')
    } finally {
      set_submitting(false)
    }
  }

  return (
    <div className="min-h-screen flex bg-slate-900">
      {/* Left panel — branding */}
      <div className="hidden lg:flex lg:w-[480px] xl:w-[560px] bg-slate-950 flex-col justify-between p-10 relative overflow-hidden">
        {/* Subtle grid pattern */}
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage: `linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)`,
            backgroundSize: '32px 32px',
          }}
        />
        {/* Accent glow */}
        <div className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full opacity-10" style={{ backgroundColor: 'var(--accent)', filter: 'blur(80px)' }} />

        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-9 h-9 rounded-lg flex items-center justify-center text-white font-bold text-sm" style={{ backgroundColor: 'var(--accent)' }}>
              OI
            </div>
            <span className="text-white/90 text-lg font-semibold tracking-tight">Open Ireland</span>
          </div>
        </div>

        <div className="relative z-10 space-y-6">
          <h1 className="text-4xl xl:text-5xl font-extrabold text-white leading-tight tracking-tight">
            Lab Scheduler
            <br />
            <span className="text-sky-400">&amp; Inventory</span>
          </h1>
          <p className="text-slate-400 text-base leading-relaxed max-w-sm">
            Book devices, manage equipment, and coordinate access for the Open Ireland testbed at Trinity College Dublin.
          </p>
          <div className="flex items-center gap-6 pt-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-white">200+</div>
              <div className="text-xs text-slate-500 uppercase tracking-wider">Devices</div>
            </div>
            <div className="w-px h-10 bg-slate-700" />
            <div className="text-center">
              <div className="text-2xl font-bold text-white">15</div>
              <div className="text-xs text-slate-500 uppercase tracking-wider">Types</div>
            </div>
            <div className="w-px h-10 bg-slate-700" />
            <div className="text-center">
              <div className="text-2xl font-bold text-white">24/7</div>
              <div className="text-xs text-slate-500 uppercase tracking-wider">Access</div>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-600">
          Trinity College Dublin &middot; CONNECT Centre
        </div>
      </div>

      {/* Right panel — form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[400px]">
          {/* Mobile branding */}
          <div className="lg:hidden text-center mb-10">
            <div className="inline-flex items-center gap-2.5 mb-3">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold text-xs" style={{ backgroundColor: 'var(--accent)' }}>
                OI
              </div>
              <span className="text-slate-900 dark:text-white text-lg font-semibold tracking-tight">Open Ireland Lab</span>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400">Scheduler & Inventory Management</p>
          </div>

          {/* Form header */}
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              {mode === 'login' ? 'Welcome back' : 'Create account'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
              {mode === 'login' ? 'Sign in to access the lab scheduler.' : 'Register for a new account.'}
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300 animate-shake">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-5 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-sm text-emerald-700 dark:text-emerald-300">
              {success}
            </div>
          )}

          <form onSubmit={mode === 'login' ? handle_login : handle_register} className="space-y-5">
            <div>
              <label htmlFor="username" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Username
              </label>
              <input
                id="username"
                type="text"
                required
                value={username}
                onChange={(e) => set_username(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:border-sky-500 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20 dark:focus:ring-sky-400/20 outline-none transition-all"
                placeholder="Enter your username"
                autoFocus
                autoComplete="username"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => set_email(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:border-sky-500 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20 dark:focus:ring-sky-400/20 outline-none transition-all"
                  placeholder="Enter your email"
                  autoComplete="email"
                />
              </div>
            )}

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => set_password(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:border-sky-500 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20 dark:focus:ring-sky-400/20 outline-none transition-all"
                placeholder="Enter your password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              />
            </div>

            {mode === 'register' && (
              <div>
                <button
                  type="button"
                  onClick={() => set_show_admin(!show_admin)}
                  className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300 transition-colors"
                >
                  {show_admin ? 'Hide' : 'Have an'} admin secret?
                </button>
                {show_admin && (
                  <input
                    type="password"
                    value={admin_secret}
                    onChange={(e) => set_admin_secret(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg text-sm mt-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:border-sky-500 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20 dark:focus:ring-sky-400/20 outline-none transition-all"
                    placeholder="Admin secret (optional)"
                  />
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm hover:shadow-md active:scale-[0.98]"
              style={{ backgroundColor: 'var(--accent)' }}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--accent-hover)'}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'var(--accent)'}
            >
              {submitting ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  {mode === 'login' ? 'Signing in...' : 'Creating account...'}
                </span>
              ) : (
                mode === 'login' ? 'Sign In' : 'Create Account'
              )}
            </button>
          </form>

          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => { set_mode(mode === 'login' ? 'register' : 'login'); set_error(''); set_success('') }}
              className="text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
            >
              {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
              <span className="font-medium" style={{ color: 'var(--accent)' }}>
                {mode === 'login' ? 'Register' : 'Sign in'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
