'use client'

import { FormEvent, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'

export default function AdminLoginPage() {
  const router = useRouter()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const loginInFlight = useRef(false)

  const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    if (loginInFlight.current) return
    loginInFlight.current = true

    setLoading(true)
    setError('')

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email,
          password,
        }),
      })

      const data = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(
          data?.error || 'Email ou mot de passe incorrect.'
        )
      }

      router.push('/admin')
      router.refresh()
    } catch (error) {
      console.error('Login error:', error)

      setError(
        error instanceof Error
          ? error.message
          : 'Une erreur est survenue.'
      )
    } finally {
      loginInFlight.current = false
      setLoading(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#faf7f0] px-6">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#6d202a]">
            Dar Saveurs
          </p>

          <h1 className="mt-3 font-serif text-5xl text-[#6d202a]">
            Administration
          </h1>

          <p className="mt-3 text-sm text-gray-500">
            Connectez-vous pour accéder au dashboard.
          </p>
        </div>

        <div className="bg-white p-8 shadow-sm">
          <form onSubmit={handleLogin} className="space-y-6">
            {/* EMAIL */}
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-xs font-semibold uppercase tracking-widest text-gray-600"
              >
                Email
              </label>

              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                className="h-12 w-full border-b border-gray-300 bg-transparent px-1 text-sm text-[#24130f] outline-none transition focus:border-[#6d202a]"
              />
            </div>

            {/* MOT DE PASSE */}
            <div>
              <label
                htmlFor="password"
                className="mb-2 block text-xs font-semibold uppercase tracking-widest text-gray-600"
              >
                Mot de passe
              </label>

              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-12 w-full border-b border-gray-300 bg-transparent px-1 text-sm text-[#24130f] outline-none transition focus:border-[#6d202a]"
              />
            </div>

            {/* ERREUR */}
            {error && (
              <div className="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            {/* BOUTON */}
            <button
              type="submit"
              disabled={loading}
              className="h-14 w-full bg-[#6d202a] text-xs font-semibold uppercase tracking-widest text-white transition hover:bg-[#431b21] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? 'Connexion...' : 'Se connecter'}
            </button>
          </form>
        </div>

        <div className="mt-6 text-center">
          <a
            href="/"
            className="text-xs uppercase tracking-widest text-gray-500 transition hover:text-[#6d202a]"
          >
            ← Retour au site
          </a>
        </div>
      </div>
    </main>
  )
}
