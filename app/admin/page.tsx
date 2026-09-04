'use client'

import { useEffect, useState } from 'react'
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

type MenuItem = {
  id: string
  available: boolean
}

export default function AdminPage() {
  const router = useRouter()

  const [reservations, setReservations] = useState<Reservation[]>([])
  const [menuItems, setMenuItems] = useState<MenuItem[]>([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [checkingAuth, setCheckingAuth] = useState(true)
  const [authenticated, setAuthenticated] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)

  // =====================================================
  // VERIFICATION DE L'AUTHENTIFICATION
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
        console.error('Authentication check error:', error)
        router.replace('/admin/login')
      } finally {
        setCheckingAuth(false)
      }
    }

    checkAuthentication()
  }, [router])

  // =====================================================
  // CHARGER LES DONNEES DU DASHBOARD
  // =====================================================

  useEffect(() => {
    if (checkingAuth || !authenticated) {
      return
    }

    async function loadDashboard() {
      try {
        setLoading(true)
        setError('')

        // -----------------------------------------------
        // RESERVATIONS
        // -----------------------------------------------

        const reservationsResponse = await fetch(
          '/api/reservations',
          {
            cache: 'no-store',
          }
        )

        if (!reservationsResponse.ok) {
          if (reservationsResponse.status === 401) {
            router.replace('/admin/login')
            return
          }

          throw new Error(
            'Impossible de récupérer les réservations'
          )
        }

        const reservationsData: Reservation[] =
          await reservationsResponse.json()

        setReservations(reservationsData)

        // -----------------------------------------------
        // MENU ADMIN
        // -----------------------------------------------

        const menuResponse = await fetch(
          '/api/admin/menu',
          {
            cache: 'no-store',
          }
        )

        if (!menuResponse.ok) {
          if (menuResponse.status === 401) {
            router.replace('/admin/login')
            return
          }

          throw new Error(
            'Impossible de récupérer le menu'
          )
        }

        const menuData: MenuItem[] =
          await menuResponse.json()

        setMenuItems(menuData)
      } catch (error) {
        console.error(error)

        setError(
          error instanceof Error
            ? error.message
            : 'Impossible de charger le dashboard.'
        )
      } finally {
        setLoading(false)
      }
    }

    loadDashboard()
  }, [authenticated, checkingAuth, router])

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
      console.error(
        'Logout error:',
        error
      )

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
  // STATISTIQUES RESERVATIONS
  // =====================================================

  const totalReservations =
    reservations.length

  const pendingReservations =
    reservations.filter(
      (reservation) =>
        reservation.status === 'PENDING'
    ).length

  const confirmedReservations =
    reservations.filter(
      (reservation) =>
        reservation.status === 'CONFIRMED'
    ).length

  const completedReservations =
    reservations.filter(
      (reservation) =>
        reservation.status === 'COMPLETED'
    ).length

  const cancelledReservations =
    reservations.filter(
      (reservation) =>
        reservation.status === 'CANCELLED'
    ).length

  // =====================================================
  // STATISTIQUES MENU
  // =====================================================

  const totalMenuItems =
    menuItems.length

  const availableMenuItems =
    menuItems.filter(
      (item) => item.available
    ).length

  const unavailableMenuItems =
    menuItems.filter(
      (item) => !item.available
    ).length

  // =====================================================
  // 3 DERNIERES RESERVATIONS
  // =====================================================

  const latestReservations =
    [...reservations]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() -
          new Date(a.createdAt).getTime()
      )
      .slice(0, 3)

  // =====================================================
  // STYLE STATUT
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
  // LABEL STATUT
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
  // PAGE ADMIN
  // =====================================================

  return (
    <main className="min-h-screen bg-[#faf7f0] text-[#24130f]">

      {/* ================================================= */}
      {/* NAVIGATION */}
      {/* ================================================= */}

      <header className="sticky top-0 z-30 border-b border-[#e8ddcb] bg-[#faf7f0]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">

          {/* LOGO */}
          <div>
            <div className="font-serif text-2xl tracking-[0.12em] text-[#6d202a]">
              DAR SAVEURS
            </div>

            <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-gray-500">
              Administration
            </p>
          </div>

          {/* NAVIGATION */}
          <nav className="flex items-center gap-3 sm:gap-6">

            <a
              href="/admin"
              className="text-xs font-semibold uppercase tracking-widest text-[#6d202a]"
            >
              Dashboard
            </a>

            <a
              href="/admin/reservations"
              className="hidden text-xs uppercase tracking-widest text-gray-500 transition hover:text-[#6d202a] sm:block"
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

        {/* ================================================= */}
        {/* TITRE */}
        {/* ================================================= */}

        <div className="mb-10">

          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#6d202a]">
            Vue générale
          </p>

          <h1 className="mt-3 font-serif text-5xl text-[#6d202a]">
            Tableau de bord
          </h1>

          <p className="mt-3 text-sm text-gray-500">
            Suivez l'activité de Dar Saveurs.
          </p>

        </div>

        {/* ================================================= */}
        {/* ERREUR */}
        {/* ================================================= */}

        {error && (
          <div className="mb-6 rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* ================================================= */}
        {/* STATISTIQUES RESERVATIONS */}
        {/* ================================================= */}

        {!loading && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

            {/* TOTAL */}
            <div className="rounded bg-white p-6 shadow-sm">
              <p className="text-xs uppercase tracking-widest text-gray-500">
                Réservations
              </p>

              <p className="mt-3 font-serif text-4xl text-[#6d202a]">
                {totalReservations}
              </p>

              <p className="mt-2 text-sm text-gray-500">
                au total
              </p>
            </div>

            {/* EN ATTENTE */}
            <div className="rounded bg-white p-6 shadow-sm">
              <p className="text-xs uppercase tracking-widest text-gray-500">
                En attente
              </p>

              <p className="mt-3 font-serif text-4xl text-yellow-700">
                {pendingReservations}
              </p>

              <p className="mt-2 text-sm text-gray-500">
                à traiter
              </p>
            </div>

            {/* CONFIRMEES */}
            <div className="rounded bg-white p-6 shadow-sm">
              <p className="text-xs uppercase tracking-widest text-gray-500">
                Confirmées
              </p>

              <p className="mt-3 font-serif text-4xl text-green-700">
                {confirmedReservations}
              </p>

              <p className="mt-2 text-sm text-gray-500">
                réservations
              </p>
            </div>

            {/* TERMINEES */}
            <div className="rounded bg-white p-6 shadow-sm">
              <p className="text-xs uppercase tracking-widest text-gray-500">
                Terminées
              </p>

              <p className="mt-3 font-serif text-4xl text-blue-700">
                {completedReservations}
              </p>

              <p className="mt-2 text-sm text-gray-500">
                réservations
              </p>
            </div>

          </div>
        )}

        {/* ================================================= */}
        {/* STATISTIQUES MENU */}
        {/* ================================================= */}

        {!loading && (
          <div className="mt-6 grid gap-4 sm:grid-cols-3">

            {/* TOTAL PLATS */}
            <div className="rounded bg-[#6d202a] p-6 text-white">
              <p className="text-xs uppercase tracking-widest text-white/60">
                Plats
              </p>

              <p className="mt-3 font-serif text-4xl">
                {totalMenuItems}
              </p>

              <p className="mt-2 text-sm text-white/60">
                au total
              </p>
            </div>

            {/* DISPONIBLES */}
            <div className="rounded bg-white p-6 shadow-sm">
              <p className="text-xs uppercase tracking-widest text-gray-500">
                Disponibles
              </p>

              <p className="mt-3 font-serif text-4xl text-green-700">
                {availableMenuItems}
              </p>

              <p className="mt-2 text-sm text-gray-500">
                visibles sur le site
              </p>
            </div>

            {/* INDISPONIBLES */}
            <div className="rounded bg-white p-6 shadow-sm">
              <p className="text-xs uppercase tracking-widest text-gray-500">
                Indisponibles
              </p>

              <p className="mt-3 font-serif text-4xl text-red-700">
                {unavailableMenuItems}
              </p>

              <p className="mt-2 text-sm text-gray-500">
                masqués du site
              </p>
            </div>

          </div>
        )}

        {/* ================================================= */}
        {/* ACTIONS RAPIDES */}
        {/* ================================================= */}

        <div className="mt-8 flex flex-wrap justify-end gap-3">

          <a
            href="/admin/reservations"
            className="rounded border border-[#6d202a] px-5 py-3 text-xs font-semibold uppercase tracking-widest text-[#6d202a] transition hover:bg-[#6d202a] hover:text-white"
          >
            Voir les réservations →
          </a>

          <a
            href="/admin/menu"
            className="rounded bg-[#6d202a] px-5 py-3 text-xs font-semibold uppercase tracking-widest text-white transition hover:bg-[#431b21]"
          >
            Gérer le menu →
          </a>

        </div>

        {/* ================================================= */}
        {/* APERCU RESERVATIONS */}
        {/* ================================================= */}

        <div className="mt-10">

          <div className="mb-5 flex items-end justify-between">

            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#6d202a]">
                Activité récente
              </p>

              <h2 className="mt-2 font-serif text-3xl text-[#6d202a]">
                Dernières réservations
              </h2>
            </div>

            <a
              href="/admin/reservations"
              className="text-sm font-semibold text-[#6d202a] transition hover:underline"
            >
              Tout voir →
            </a>

          </div>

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
            latestReservations.length === 0 && (
              <div className="rounded bg-white p-8 shadow-sm">
                <p className="text-gray-600">
                  Aucune réservation pour le moment.
                </p>
              </div>
            )}

          {/* DERNIERES RESERVATIONS */}
          {!loading &&
            latestReservations.length > 0 && (
              <div className="overflow-hidden rounded bg-white shadow-sm">

                <div className="overflow-x-auto">

                  <table className="w-full min-w-[850px] text-left">

                    <thead className="border-b bg-[#e8ddcb]">
                      <tr>

                        <th className="px-5 py-4 text-xs uppercase tracking-wider">
                          Client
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
                          Statut
                        </th>

                      </tr>
                    </thead>

                    <tbody>

                      {latestReservations.map(
                        (reservation) => (
                          <tr
                            key={reservation.id}
                            className="border-b last:border-b-0"
                          >

                            {/* CLIENT */}
                            <td className="px-5 py-5">

                              <div className="font-medium">
                                {reservation.fullName}
                              </div>

                              {reservation.specialRequest && (
                                <div className="mt-1 max-w-xs truncate text-sm text-gray-500">
                                  {reservation.specialRequest}
                                </div>
                              )}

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
                            <td className="px-5 py-5 text-sm">
                              {reservation.guests}
                            </td>

                            {/* STATUT */}
                            <td className="px-5 py-5">

                              <span
                                className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusClass(
                                  reservation.status
                                )}`}
                              >
                                {getStatusLabel(
                                  reservation.status
                                )}
                              </span>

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

        {/* ================================================= */}
        {/* INFORMATIONS COMPLEMENTAIRES */}
        {/* ================================================= */}

        {!loading && (
          <div className="mt-8 grid gap-4 sm:grid-cols-2">

            {/* RESERVATIONS ANNULEES */}
            <div className="rounded border border-[#e8ddcb] bg-white p-6">

              <p className="text-xs uppercase tracking-widest text-gray-500">
                Annulées
              </p>

              <p className="mt-2 font-serif text-3xl text-red-700">
                {cancelledReservations}
              </p>

              <p className="mt-1 text-sm text-gray-500">
                réservations annulées
              </p>

            </div>

            {/* ETAT DU MENU */}
            <div className="rounded border border-[#e8ddcb] bg-white p-6">

              <p className="text-xs uppercase tracking-widest text-gray-500">
                État du menu
              </p>

              <p className="mt-2 font-serif text-3xl text-[#6d202a]">
                {availableMenuItems}/{totalMenuItems}
              </p>

              <p className="mt-1 text-sm text-gray-500">
                plats actuellement disponibles
              </p>

            </div>

          </div>
        )}

      </div>
    </main>
  )
}
