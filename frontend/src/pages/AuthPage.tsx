import { FormEvent, useEffect, useState } from 'react'
import { api, User } from '../api'
import { MonkeyLogo } from '../components/MonkeyLogo'
import monkeyTitle from '../assets/monkey.svg'

interface AuthPageProps {
  onAuthenticated: (user: User) => void
}

export function AuthPage({ onAuthenticated }: AuthPageProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [signupEnabled, setSignupEnabled] = useState(false)

  useEffect(() => {
    api.getAuthConfig()
      .then((config) => setSignupEnabled(config.signupEnabled))
      .catch(() => setSignupEnabled(false))
  }, [])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (mode === 'signup' && !signupEnabled) return
    setLoading(true)
    setError(null)
    try {
      const user = mode === 'signup'
        ? await api.signup(name, email, password)
        : await api.signin(email, password)
      onAuthenticated(user)
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Não foi possível entrar. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  const changeMode = (nextMode: 'signin' | 'signup') => {
    setMode(nextMode)
    setError(null)
    setPassword('')
  }

  return (
    <main className="min-h-screen bg-surface flex">
      <section className="hidden lg:flex lg:w-[46%] bg-primary text-on-primary p-gutter-xl flex-col justify-between">
        <div className="flex items-center gap-gutter-sm">
          <div className="w-12 h-12 flex items-center justify-center">
            <MonkeyLogo size={46} />
          </div>
          <img src={monkeyTitle} alt="Monkey" className="h-14 w-auto brightness-0 invert" />
        </div>
        <div className="max-w-md">
          <h2 className="font-headline text-display-lg-mobile lg:text-display-lg leading-tight">
            Sua coleção, seus decks.
          </h2>
          <p className="mt-gutter-lg text-body-lg text-on-primary/80">
            Organize cartas, monte decks e receba recomendações para o seu arquétipo.
          </p>
        </div>
        <p className="text-label-md text-on-primary/70">Monkey · Yu-Gi-Oh! deck manager</p>
      </section>

      <section className="flex-1 flex items-start lg:items-center justify-center px-gutter-lg pt-gutter-lg pb-gutter-xl lg:py-gutter-xl">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-gutter-sm mb-gutter-md">
            <div className="w-11 h-11 rounded-md bg-primary flex items-center justify-center">
              <MonkeyLogo size={40} />
            </div>
            <img src={monkeyTitle} alt="Monkey" className="h-12 w-auto" />
          </div>

          <div className="mb-gutter-xl">
            <h1 className="font-headline text-headline-lg text-on-surface">
              {mode === 'signin' ? 'Entrar na sua conta' : 'Criar sua conta'}
            </h1>
            <p className="text-body-md text-on-surface-variant mt-gutter-xs">
              {mode === 'signin'
                ? new URLSearchParams(window.location.search).has('invite')
                  ? 'Entre para aceitar o convite de coleção.'
                  : 'Continue organizando sua coleção.'
                : 'Seus decks, sets e cartas serão privados.'}
            </p>
          </div>

          {signupEnabled && (
            <div className="flex mb-gutter-lg border-b border-outline-variant" role="tablist" aria-label="Acesso à conta">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                onClick={() => changeMode('signin')}
                className={`flex-1 py-gutter-sm text-label-lg border-b-2 ${
                  mode === 'signin' ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant'
                }`}
              >
                Entrar
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => changeMode('signup')}
                className={`flex-1 py-gutter-sm text-label-lg border-b-2 ${
                  mode === 'signup' ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant'
                }`}
              >
                Criar conta
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
            {mode === 'signup' && (
              <label className="flex flex-col gap-gutter-xs">
                <span className="text-label-lg text-on-surface">Nome</span>
                <input
                  type="text"
                  autoComplete="name"
                  required
                  minLength={2}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
            )}

            <label className="flex flex-col gap-gutter-xs">
              <span className="text-label-lg text-on-surface">E-mail</span>
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="text-label-lg text-on-surface">Senha</span>
              <input
                type="password"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                required
                minLength={8}
                aria-describedby={mode === 'signup' ? 'password-help' : undefined}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
              {mode === 'signup' && (
                <span id="password-help" className="text-label-sm text-on-surface-variant">
                  Use pelo menos 8 caracteres.
                </span>
              )}
            </label>

            {error && (
              <div role="alert" className="rounded-md bg-error-container p-gutter-md text-body-md text-on-error-container">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-gutter-sm rounded-md bg-primary text-on-primary px-gutter-lg py-gutter-md text-label-lg font-semibold disabled:opacity-60"
            >
              {loading
                ? 'Aguarde...'
                : mode === 'signin'
                  ? 'Entrar'
                  : 'Criar conta'}
            </button>
          </form>
        </div>
      </section>
    </main>
  )
}
