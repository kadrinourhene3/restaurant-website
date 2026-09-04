'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'

type ReservationStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'CANCELLED'
  | 'COMPLETED'

type Reservation = {
  id: string
  fullName: string
  phone: string
  email: string
  guests: number
  date: string
  time: string
  specialRequest: string | null
  status: ReservationStatus
  createdAt: string
}

export default function AdminReservationsPage() {
  const router = useRouter()

  const [reservations, setReservations] = useState<Reservation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [checkingAuth, setCheckingAuth] = useState(true)
  const [authenticated, setAuthenticated] = useState(false)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const updatingReservations = useRef(new Set<string>())
  const [loggingOut, setLoggingOut] = useState(false)

  // =====================================================
  // VERIFICATION AUTHENTIFICATION
  // =====================================================

  useEffect(() => {
    async function checkAuthentication() {
      try {
        const response = await fetch('/api/auth/me', {
          cache: 'no-store',
        })

        if (!response.ok) {
          router.replace('/admin/login')
          return
        }

        setAuthenticated(true)
      } catch (error) {
        console.error('Authentication error:', error)
        router.replace('/admin/login')
      } finally {
        setCheckingAuth(false)
      }
    }

    checkAuthentication()
  }, [router])

  // =====================================================
  // CHARGER LES RESERVATIONS
  // =====================================================

  useEffect(() => {
    if (checkingAuth || !authenticated) {
      return
    }

    async function loadReservations() {
      try {
        setLoading(true)
        setError('')

        const response = await fetch(
          '/api/reservations',
          {
            cache: 'no-store',
          }
        )

        if (response.status === 401) {
          router.replace('/admin/login')
          return
        }

        if (!response.ok) {
          throw new Error(
            'Impossible de récupérer les réservations'
          )
        }

        const data: Reservation[] =
          await response.json()

        setReservations(data)
      } catch (error) {
        console.error(
          'Erreur chargement réservations:',
          error
        )

        setError(
          error instanceof Error
            ? error.message
            : 'Impossible de charger les réservations.'
        )
      } finally {
        setLoading(false)
      }
    }

    loadReservations()
  }, [authenticated, checkingAuth, router])

  // =====================================================
  // MODIFIER LE STATUT
  // =====================================================

  const updateStatus = async (
    id: string,
    status: ReservationStatus
  ) => {
    if (updatingReservations.current.has(id)) return
    updatingReservations.current.add(id)

    try {
      setUpdatingId(id)
      setError('')

      const response = await fetch(
        `/api/reservations/${id}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            status,
          }),
        }
      )

      const data = await response.json().catch(() => null)

      if (response.status === 401) {
        router.replace('/admin/login')
        return
      }

      if (!response.ok) {
        throw new Error(
          data?.error ||
            'Impossible de modifier le statut.'
        )
      }

      if (!data?.reservation) {
        throw new Error('Le serveur n’a pas retourné la réservation modifiée.')
      }

      setReservations((currentReservations) =>
        currentReservations.map((reservation) =>
          reservation.id === id
            ? data.reservation
            : reservation
        )
      )
    } catch (error) {
      console.error(
        'Erreur modification statut:',
        error
      )

      setError(
        error instanceof Error
          ? error.message
          : 'Impossible de modifier le statut.'
      )
    } finally {
      updatingReservations.current.delete(id)
      setUpdatingId(null)
    }
  }

  // =====================================================
  // DECONNEXION
  // =====================================================

  const handleLogout = async () => {
    try {
      setLoggingOut(true)
      setError('')

      const response = await fetch(
        '/api/auth/logout',
        {
          method: 'POST',
        }
      )

      if (!response.ok) {
        throw new Error(
          'Impossible de se déconnecter'
        )
      }

      router.replace('/admin/login')
      router.refresh()
    } catch (error) {
      console.error('Logout error:', error)

      setError(
        error instanceof Error
          ? error.message
          : 'Impossible de se déconnecter.'
      )
    } finally {
      setLoggingOut(false)
    }
  }

  // =====================================================
  // STATUT - COULEUR
  // =====================================================

  const getStatusClass = (
    status: ReservationStatus
  ) => {
    switch (status) {
      case 'PENDING':
        return 'bg-yellow-100 text-yellow-800'

      case 'CONFIRMED':
        return 'bg-green-100 text-green-800'

      case 'CANCELLED':
        return 'bg-red-100 text-red-800'

      case 'COMPLETED':
        return 'bg-blue-100 text-blue-800'

      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  // =====================================================
  // STATUT - TEXTE
  // =====================================================

  const getStatusLabel = (
    status: ReservationStatus
  ) => {
    switch (status) {
      case 'PENDING':
        return 'En attente'

      case 'CONFIRMED':
        return 'Confirmée'

      case 'CANCELLED':
        return 'Annulée'

      case 'COMPLETED':
        return 'Terminée'

      default:
        return status
    }
  }

  // =====================================================
  // VERIFICATION SESSION
  // =====================================================

  if (checkingAuth || !authenticated) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#faf7f0]">
        <p className="text-sm text-gray-600">
          Vérification de votre session...
        </p>
      </main>
    )
  }

  // =====================================================
  // PAGE
  // =====================================================

  return (
    <main className="min-h-screen bg-[#faf7f0] text-[#24130f]">

      {/* ================================================= */}
      {/* NAVIGATION */}
      {/* ================================================= */}

      <header className="sticky top-0 z-30 border-b border-[#e8ddcb] bg-[#faf7f0]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div>
            <a
              href="/admin"
              className="font-serif text-2xl tracking-[0.12em] text-[#6d202a]"
            >
              DAR SAVEURS
            </a>

            <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-gray-500">
              Administration
            </p>
          </div>

          <nav className="flex items-center gap-3 sm:gap-6">

            <a
              href="/admin"
              className="text-xs uppercase tracking-widest text-gray-500 transition hover:text-[#6d202a]"
            >
              Dashboard
            </a>

            <a
              href="/admin/reservations"
              className="text-xs font-semibold uppercase tracking-widest text-[#6d202a]"
            >
              Réservations
            </a>

            <a
              href="/admin/menu"
              className="text-xs uppercase tracking-widest text-gray-500 transition hover:text-[#6d202a]"
            >
              Menu
            </a>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="rounded bg-[#6d202a] px-4 py-2 text-xs font-semibold uppercase tracking-widest text-white transition hover:bg-[#431b21] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loggingOut
                ? '...'
                : 'Déconnexion'}
            </button>
          </nav>
        </div>
      </header>

      {/* ================================================= */}
      {/* CONTENU */}
      {/* ================================================= */}

      <div className="mx-auto max-w-7xl px-6 py-10">

        {/* TITRE */}
        <div className="mb-10">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#6d202a]">
            Gestion
          </p>

          <h1 className="mt-3 font-serif text-5xl text-[#6d202a]">
            Réservations
          </h1>

          <p className="mt-3 text-sm text-gray-500">
            Consultez et gérez toutes les réservations.
          </p>
        </div>

        {/* ERREUR */}
        {error && (
          <div className="mb-6 rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* CHARGEMENT */}
        {loading && (
          <div className="rounded bg-white p-8 shadow-sm">
            <p className="text-sm text-gray-600">
              Chargement des réservations...
            </p>
          </div>
        )}

        {/* AUCUNE RESERVATION */}
        {!loading &&
          !error &&
          reservations.length === 0 && (
            <div className="rounded bg-white p-8 shadow-sm">
              <p className="text-gray-600">
                Aucune réservation pour le moment.
              </p>
            </div>
          )}

        {/* TABLEAU */}
        {!loading &&
          !error &&
          reservations.length > 0 && (
            <div className="overflow-hidden rounded bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1200px] text-left">

                  <thead className="border-b bg-[#e8ddcb]">
                    <tr>
                      <th className="px-5 py-4 text-xs uppercase tracking-wider">
                        Client
                      </th>

                      <th className="px-5 py-4 text-xs uppercase tracking-wider">
                        Téléphone
                      </th>

                      <th className="px-5 py-4 text-xs uppercase tracking-wider">
                        Email
                      </th>

                      <th className="px-5 py-4 text-xs uppercase tracking-wider">
                        Date
                      </th>

                      <th className="px-5 py-4 text-xs uppercase tracking-wider">
                        Heure
                      </th>

                      <th className="px-5 py-4 text-xs uppercase tracking-wider">
                        Convives
                      </th>

                      <th className="px-5 py-4 text-xs uppercase tracking-wider">
                        Demande
                      </th>

                      <th className="px-5 py-4 text-xs uppercase tracking-wider">
                        Statut
                      </th>

                      <th className="px-5 py-4 text-xs uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {reservations.map(
                      (reservation) => (
                        <tr
                          key={reservation.id}
                          className="border-b align-top last:border-b-0"
                        >

                          {/* CLIENT */}
                          <td className="px-5 py-5">
                            <div className="font-medium">
                              {reservation.fullName}
                            </div>
                          </td>

                          {/* TELEPHONE */}
                          <td className="px-5 py-5 text-sm">
                            {reservation.phone}
                          </td>

                          {/* EMAIL */}
                          <td className="px-5 py-5 text-sm text-gray-600">
                            {reservation.email}
                          </td>

                          {/* DATE */}
                          <td className="px-5 py-5 text-sm">
                            {new Date(
                              reservation.date
                            ).toLocaleDateString(
                              'fr-FR'
                            )}
                          </td>

                          {/* HEURE */}
                          <td className="px-5 py-5 text-sm">
                            {reservation.time}
                          </td>

                          {/* CONVIVES */}
                          <td className="px-5 py-5 text-sm text-center">
                            {reservation.guests}
                          </td>

                          {/* DEMANDE */}
                          <td className="max-w-xs px-5 py-5 text-sm text-gray-600">
                            {reservation.specialRequest ||
                              '—'}
                          </td>

                          {/* STATUT */}
                          <td className="px-5 py-5">
                            <span
                              className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${getStatusClass(
                                reservation.status
                              )}`}
                            >
                              {getStatusLabel(
                                reservation.status
                              )}
                            </span>
                          </td>

                          {/* ACTIONS */}
                          <td className="px-5 py-5">
                            <div className="flex flex-wrap gap-2">

                              {/* CONFIRMER */}
                              {reservation.status ===
                                'PENDING' && (
                                <button
                                  type="button"
                                  disabled={
                                    updatingId ===
                                    reservation.id
                                  }
                                  onClick={() =>
                                    updateStatus(
                                      reservation.id,
                                      'CONFIRMED'
                                    )
                                  }
                                  className="rounded bg-green-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {updatingId ===
                                  reservation.id
                                    ? '...'
                                    : 'Confirmer'}
                                </button>
                              )}

                              {/* ANNULER */}
                              {reservation.status !==
                                'CANCELLED' &&
                                reservation.status !==
                                  'COMPLETED' && (
                                  <button
                                    type="button"
                                    disabled={
                                      updatingId ===
                                      reservation.id
                                    }
                                    onClick={() =>
                                      updateStatus(
                                        reservation.id,
                                        'CANCELLED'
                                      )
                                    }
                                    className="rounded bg-red-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {updatingId ===
                                    reservation.id
                                      ? '...'
                                      : 'Annuler'}
                                  </button>
                                )}

                              {/* TERMINER */}
                              {reservation.status ===
                                'CONFIRMED' && (
                                <button
                                  type="button"
                                  disabled={
                                    updatingId ===
                                    reservation.id
                                  }
                                  onClick={() =>
                                    updateStatus(
                                      reservation.id,
                                      'COMPLETED'
                                    )
                                  }
                                  className="rounded bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {updatingId ===
                                  reservation.id
                                    ? '...'
                                    : 'Terminer'}
                                </button>
                              )}

                              {/* REACTIVER */}
                              {reservation.status ===
                                'CANCELLED' && (
                                <button
                                  type="button"
                                  disabled={
                                    updatingId ===
                                    reservation.id
                                  }
                                  onClick={() =>
                                    updateStatus(
                                      reservation.id,
                                      'PENDING'
                                    )
                                  }
                                  className="rounded bg-yellow-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-yellow-700 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {updatingId ===
                                  reservation.id
                                    ? '...'
                                    : 'Réactiver'}
                                </button>
                              )}

                            </div>
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
      </div>
    </main>
  )
}
