'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'

type MenuItem = {
  id: string
  name: string
  description: string
  price: number
  image: string
  tags: string[]
  chef: boolean
  available: boolean
  categoryId: string
  category: {
    id: string
    name: string
    slug: string
  }
}

type Category = {
  id: string
  name: string
  slug: string
}

type FormData = {
  name: string
  description: string
  price: string
  image: string
  tags: string
  categoryId: string
  chef: boolean
  available: boolean
}

const emptyForm: FormData = {
  name: '',
  description: '',
  price: '',
  image: '',
  tags: '',
  categoryId: '',
  chef: false,
  available: true,
}

export default function AdminMenuPage() {
  const router = useRouter()

  const [menuItems, setMenuItems] = useState<MenuItem[]>([])
  const [categories, setCategories] = useState<Category[]>([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)
  const itemOperations = useRef(new Set<string>())

  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const [formData, setFormData] = useState<FormData>(emptyForm)

  // =====================================================
  // CHARGER MENU + CATEGORIES
  // =====================================================

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true)
        setError('')

        // Vérifier l'authentification
        const authResponse = await fetch('/api/auth/me', {
          method: 'GET',
          cache: 'no-store',
        })

        if (!authResponse.ok) {
          router.replace('/admin/login')
          return
        }

        // Charger le menu
        const menuResponse = await fetch('/api/admin/menu', {
          method: 'GET',
          cache: 'no-store',
        })

        if (menuResponse.status === 401) {
          router.replace('/admin/login')
          return
        }

        if (!menuResponse.ok) {
          const data = await menuResponse.json().catch(() => null)

          throw new Error(
            data?.error || 'Impossible de récupérer le menu'
          )
        }

        const menuData: MenuItem[] = await menuResponse.json()

        setMenuItems(menuData)

        // Charger les catégories
        const categoriesResponse = await fetch('/api/categories', {
          method: 'GET',
          cache: 'no-store',
        })

        if (categoriesResponse.status === 401) {
          router.replace('/admin/login')
          return
        }

        if (!categoriesResponse.ok) {
          const data = await categoriesResponse.json().catch(() => null)

          throw new Error(
            data?.error ||
              'Impossible de récupérer les catégories'
          )
        }

        const categoriesData: Category[] =
          await categoriesResponse.json()

        setCategories(categoriesData)

        if (categoriesData.length > 0) {
          setFormData((current) => ({
            ...current,
            categoryId:
              current.categoryId || categoriesData[0].id,
          }))
        }
      } catch (error) {
        console.error('Erreur chargement menu:', error)

        setError(
          error instanceof Error
            ? error.message
            : 'Impossible de charger le menu.'
        )
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [router])

  // =====================================================
  // MODIFIER LES CHAMPS
  // =====================================================

  const handleInputChange = (
    field: keyof FormData,
    value: string | boolean
  ) => {
    setFormData((current) => ({
      ...current,
      [field]: value,
    }))

    setFormError('')
  }

  // =====================================================
  // RESET FORMULAIRE
  // =====================================================

  const resetForm = () => {
    setShowForm(false)
    setEditingId(null)
    setFormError('')

    setFormData({
      ...emptyForm,
      categoryId: categories[0]?.id || '',
    })
  }

  // =====================================================
  // OUVRIR FORMULAIRE AJOUT
  // =====================================================

  const handleOpenCreate = () => {
    setEditingId(null)
    setFormError('')

    setFormData({
      ...emptyForm,
      categoryId: categories[0]?.id || '',
    })

    setShowForm(true)

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }

  // =====================================================
  // OUVRIR FORMULAIRE MODIFICATION
  // =====================================================

  const handleOpenEdit = (item: MenuItem) => {
    setEditingId(item.id)
    setFormError('')

    setFormData({
      name: item.name,
      description: item.description,
      price: String(item.price),
      image: item.image,
      tags: item.tags.join(', '),
      categoryId: item.categoryId,
      chef: item.chef,
      available: item.available,
    })

    setShowForm(true)

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }

  // =====================================================
  // FERMER FORMULAIRE
  // =====================================================

  const handleCancelForm = () => {
    if (saving) {
      return
    }

    resetForm()
  }

  // =====================================================
  // AJOUTER OU MODIFIER UN PLAT
  // =====================================================

  const handleSubmitMenuItem = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault()

    if (savingRef.current) return
    savingRef.current = true

    setSaving(true)
    setFormError('')
    setError('')

    try {
      if (!formData.name.trim()) {
        throw new Error(
          'Le nom du plat est obligatoire.'
        )
      }

      if (!formData.description.trim()) {
        throw new Error(
          'La description est obligatoire.'
        )
      }

      if (!formData.price) {
        throw new Error(
          'Le prix est obligatoire.'
        )
      }

      if (!formData.image.trim()) {
        throw new Error(
          "L'URL de l'image est obligatoire."
        )
      }

      if (!formData.categoryId) {
        throw new Error(
          'La catégorie est obligatoire.'
        )
      }

      const price = Number(formData.price)

      if (!Number.isInteger(price) || price < 0) {
        throw new Error(
          'Le prix doit être un nombre entier positif.'
        )
      }

      const tags = formData.tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean)

      const payload = {
        name: formData.name.trim(),
        description: formData.description.trim(),
        price,
        image: formData.image.trim(),
        tags,
        categoryId: formData.categoryId,
        chef: formData.chef,
        available: formData.available,
      }

      // =================================================
      // MODIFICATION
      // =================================================

      if (editingId) {
        const response = await fetch(
          `/api/menu/${editingId}`,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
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
              'Impossible de modifier le plat.'
          )
        }

        if (!data?.menuItem) {
          throw new Error(
            'Le serveur n’a pas retourné le plat modifié.'
          )
        }

        setMenuItems((currentItems) =>
          currentItems.map((item) =>
            item.id === editingId
              ? data.menuItem
              : item
          )
        )

        resetForm()

        return
      }

      // =================================================
      // CREATION
      // =================================================

      const response = await fetch('/api/menu', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })

      const data = await response.json().catch(() => null)

      if (response.status === 401) {
        router.replace('/admin/login')
        return
      }

      if (!response.ok) {
        throw new Error(
          data?.error ||
            "Impossible d'ajouter le plat."
        )
      }

      if (!data?.menuItem) {
        throw new Error(
          'Le serveur n’a pas retourné le plat créé.'
        )
      }

      setMenuItems((currentItems) => [
        ...currentItems,
        data.menuItem,
      ])

      resetForm()
    } catch (error) {
      console.error(
        'Erreur sauvegarde plat:',
        error
      )

      setFormError(
        error instanceof Error
          ? error.message
          : 'Impossible de sauvegarder le plat.'
      )
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  // =====================================================
  // SUPPRIMER UN PLAT
  // =====================================================

  const handleDelete = async (id: string) => {
    const confirmed = window.confirm(
      'Êtes-vous sûr de vouloir supprimer ce plat ? Cette action est irréversible.'
    )

    if (!confirmed) {
      return
    }

    if (itemOperations.current.has(id)) return
    itemOperations.current.add(id)

    try {
      setDeletingId(id)
      setError('')

      const response = await fetch(
        `/api/menu/${id}`,
        {
          method: 'DELETE',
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
            'Impossible de supprimer le plat.'
        )
      }

      setMenuItems((currentItems) =>
        currentItems.filter(
          (item) => item.id !== id
        )
      )
    } catch (error) {
      console.error(
        'Erreur suppression plat:',
        error
      )

      setError(
        error instanceof Error
          ? error.message
          : 'Impossible de supprimer le plat.'
      )
    } finally {
      itemOperations.current.delete(id)
      setDeletingId(null)
    }
  }

  // =====================================================
  // ACTIVER / DESACTIVER UN PLAT
  // =====================================================

  const handleToggleAvailability = async (
    item: MenuItem
  ) => {
    if (itemOperations.current.has(item.id)) return
    itemOperations.current.add(item.id)

    try {
      setTogglingId(item.id)
      setError('')

      const response = await fetch(
        `/api/menu/${item.id}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            available: !item.available,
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
            'Impossible de modifier la disponibilité.'
        )
      }

      if (!data?.menuItem) {
        throw new Error(
          'Le serveur n’a pas retourné le plat modifié.'
        )
      }

      setMenuItems((currentItems) =>
        currentItems.map((currentItem) =>
          currentItem.id === item.id
            ? data.menuItem
            : currentItem
        )
      )
    } catch (error) {
      console.error(
        'Erreur disponibilité:',
        error
      )

      setError(
        error instanceof Error
          ? error.message
          : 'Impossible de modifier la disponibilité.'
      )
    } finally {
      itemOperations.current.delete(item.id)
      setTogglingId(null)
    }
  }

  // =====================================================
  // LOADING
  // =====================================================

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#faf7f0]">
        <p className="text-sm text-gray-600">
          Chargement du menu...
        </p>
      </main>
    )
  }

  // =====================================================
  // PAGE
  // =====================================================

  return (
    <main className="min-h-screen bg-[#faf7f0] px-6 py-10 text-[#24130f]">
      <div className="mx-auto max-w-7xl">

        {/* HEADER */}
        <div className="mb-10 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#6d202a]">
              Administration
            </p>

            <h1 className="mt-3 font-serif text-5xl text-[#6d202a]">
              Gestion du menu
            </h1>

            <p className="mt-3 text-sm text-gray-500">
              Ajoutez, modifiez et gérez les plats de Dar Saveurs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">

            <button
              type="button"
              onClick={handleOpenCreate}
              className="rounded bg-[#6d202a] px-4 py-3 text-xs font-semibold uppercase tracking-widest text-white transition hover:bg-[#431b21]"
            >
              + Ajouter un plat
            </button>

            <a
              href="/admin"
              className="text-xs uppercase tracking-widest text-gray-500 transition hover:text-[#6d202a]"
            >
              Réservations
            </a>

            <a
              href="/"
              className="text-xs uppercase tracking-widest text-gray-500 transition hover:text-[#6d202a]"
            >
              Retour au site
            </a>
          </div>
        </div>

        {/* ERREUR GENERALE */}
        {error && (
          <div className="mb-6 rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* FORMULAIRE */}
        {showForm && (
          <div className="mb-10 rounded bg-white p-6 shadow-sm lg:p-8">

            <div className="mb-6 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#6d202a]">
                  {editingId
                    ? 'Modification'
                    : 'Nouveau plat'}
                </p>

                <h2 className="mt-2 font-serif text-3xl text-[#6d202a]">
                  {editingId
                    ? 'Modifier le plat'
                    : 'Ajouter un plat'}
                </h2>
              </div>

              <button
                type="button"
                onClick={handleCancelForm}
                disabled={saving}
                className="text-xs uppercase tracking-widest text-gray-500 transition hover:text-[#6d202a] disabled:opacity-50"
              >
                Fermer
              </button>
            </div>

            {formError && (
              <div className="mb-6 rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {formError}
              </div>
            )}

            <form
              onSubmit={handleSubmitMenuItem}
              className="grid gap-6 md:grid-cols-2"
            >

              {/* NOM */}
              <label className="grid gap-2 text-xs font-semibold uppercase tracking-wider text-gray-600">
                Nom du plat

                <input
                  required
                  type="text"
                  value={formData.name}
                  onChange={(e) =>
                    handleInputChange(
                      'name',
                      e.target.value
                    )
                  }
                  placeholder="Ex: Couscous Royal"
                  className="h-12 border-b border-gray-300 bg-transparent px-1 text-sm font-normal tracking-normal text-[#24130f] outline-none transition focus:border-[#6d202a]"
                />
              </label>

              {/* PRIX */}
              <label className="grid gap-2 text-xs font-semibold uppercase tracking-wider text-gray-600">
                Prix (DA)

                <input
                  required
                  type="number"
                  min="0"
                  step="1"
                  value={formData.price}
                  onChange={(e) =>
                    handleInputChange(
                      'price',
                      e.target.value
                    )
                  }
                  placeholder="1850"
                  className="h-12 border-b border-gray-300 bg-transparent px-1 text-sm font-normal tracking-normal text-[#24130f] outline-none transition focus:border-[#6d202a]"
                />
              </label>

              {/* CATEGORIE */}
              <label className="grid gap-2 text-xs font-semibold uppercase tracking-wider text-gray-600">
                Catégorie

                <select
                  required
                  value={formData.categoryId}
                  onChange={(e) =>
                    handleInputChange(
                      'categoryId',
                      e.target.value
                    )
                  }
                  className="h-12 border-b border-gray-300 bg-transparent px-1 text-sm font-normal tracking-normal text-[#24130f] outline-none transition focus:border-[#6d202a]"
                >
                  {categories.map((category) => (
                    <option
                      key={category.id}
                      value={category.id}
                    >
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>

              {/* IMAGE */}
              <label className="grid gap-2 text-xs font-semibold uppercase tracking-wider text-gray-600">
                URL de l&apos;image

                <input
                  required
                  type="url"
                  value={formData.image}
                  onChange={(e) =>
                    handleInputChange(
                      'image',
                      e.target.value
                    )
                  }
                  placeholder="https://..."
                  className="h-12 border-b border-gray-300 bg-transparent px-1 text-sm font-normal tracking-normal text-[#24130f] outline-none transition focus:border-[#6d202a]"
                />
              </label>

              {/* DESCRIPTION */}
              <label className="grid gap-2 text-xs font-semibold uppercase tracking-wider text-gray-600 md:col-span-2">
                Description

                <textarea
                  required
                  rows={4}
                  value={formData.description}
                  onChange={(e) =>
                    handleInputChange(
                      'description',
                      e.target.value
                    )
                  }
                  placeholder="Description du plat..."
                  className="resize-none border-b border-gray-300 bg-transparent px-1 py-2 text-sm font-normal normal-case tracking-normal text-[#24130f] outline-none transition focus:border-[#6d202a]"
                />
              </label>

              {/* TAGS */}
              <label className="grid gap-2 text-xs font-semibold uppercase tracking-wider text-gray-600">
                Tags

                <input
                  type="text"
                  value={formData.tags}
                  onChange={(e) =>
                    handleInputChange(
                      'tags',
                      e.target.value
                    )
                  }
                  placeholder="Tradition, Signature"
                  className="h-12 border-b border-gray-300 bg-transparent px-1 text-sm font-normal normal-case tracking-normal text-[#24130f] outline-none transition focus:border-[#6d202a]"
                />

                <span className="text-[11px] font-normal normal-case tracking-normal text-gray-400">
                  Séparez les tags par des virgules.
                </span>
              </label>

              {/* OPTIONS */}
              <div className="flex flex-col justify-center gap-4">

                <label className="flex items-center gap-3 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={formData.chef}
                    onChange={(e) =>
                      handleInputChange(
                        'chef',
                        e.target.checked
                      )
                    }
                  />

                  Choix du chef
                </label>

                <label className="flex items-center gap-3 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={formData.available}
                    onChange={(e) =>
                      handleInputChange(
                        'available',
                        e.target.checked
                      )
                    }
                  />

                  Disponible
                </label>
              </div>

              {/* BOUTONS */}
              <div className="flex flex-wrap gap-3 md:col-span-2">

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded bg-[#6d202a] px-6 py-3 text-xs font-semibold uppercase tracking-widest text-white transition hover:bg-[#431b21] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving
                    ? editingId
                      ? 'Modification...'
                      : 'Ajout en cours...'
                    : editingId
                      ? 'Enregistrer les modifications'
                      : 'Ajouter le plat'}
                </button>

                <button
                  type="button"
                  onClick={handleCancelForm}
                  disabled={saving}
                  className="rounded border border-gray-300 px-6 py-3 text-xs font-semibold uppercase tracking-widest text-gray-600 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Annuler
                </button>
              </div>
            </form>
          </div>
        )}

        {/* AUCUN PLAT */}
        {!error && menuItems.length === 0 && (
          <div className="rounded bg-white p-8 shadow-sm">
            <p className="text-gray-600">
              Aucun plat disponible.
            </p>
          </div>
        )}

        {/* LISTE DES PLATS */}
        {!error && menuItems.length > 0 && (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {menuItems.map((item) => (
              <div
                key={item.id}
                className="overflow-hidden rounded bg-white shadow-sm"
              >

                {/* IMAGE */}
                <div className="relative aspect-[1.3]">
                  <img
                    src={item.image}
                    alt={item.name}
                    className="h-full w-full object-cover"
                  />

                  {!item.available && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                      <span className="rounded-full bg-white px-4 py-2 text-xs font-semibold uppercase tracking-widest text-[#6d202a]">
                        Indisponible
                      </span>
                    </div>
                  )}
                </div>

                {/* CONTENU */}
                <div className="p-6">

                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 className="font-serif text-2xl text-[#6d202a]">
                        {item.name}
                      </h2>

                      <p className="mt-1 text-xs uppercase tracking-wider text-gray-500">
                        {item.category.name}
                      </p>
                    </div>

                    <span className="whitespace-nowrap font-mono text-sm text-[#6d202a]">
                      {item.price.toLocaleString(
                        'fr-FR'
                      )}{' '}
                      DA
                    </span>
                  </div>

                  {/* DESCRIPTION */}
                  <p className="mt-4 text-sm leading-6 text-gray-600">
                    {item.description}
                  </p>

                  {/* BADGES */}
                  <div className="mt-4 flex flex-wrap items-center gap-2">

                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        item.available
                          ? 'bg-green-100 text-green-800'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {item.available
                        ? 'Disponible'
                        : 'Indisponible'}
                    </span>

                    {item.chef && (
                      <span className="rounded-full bg-yellow-100 px-3 py-1 text-xs font-semibold text-yellow-800">
                        Choix du chef
                      </span>
                    )}
                  </div>

                  {/* TAGS */}
                  {item.tags.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {item.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-gray-100 px-2 py-1 text-[10px] uppercase tracking-wider text-gray-600"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* ACTIONS */}
                  <div className="mt-6 grid grid-cols-2 gap-2">

                    {/* MODIFIER */}
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenEdit(item)
                      }
                      disabled={
                        deletingId === item.id ||
                        togglingId === item.id
                      }
                      className="rounded border border-[#6d202a] px-3 py-2 text-xs font-semibold uppercase tracking-widest text-[#6d202a] transition hover:bg-[#6d202a] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Modifier
                    </button>

                    {/* ACTIVER / DESACTIVER */}
                    <button
                      type="button"
                      onClick={() =>
                        handleToggleAvailability(item)
                      }
                      disabled={
                        togglingId === item.id ||
                        deletingId === item.id
                      }
                      className={`rounded px-3 py-2 text-xs font-semibold uppercase tracking-widest text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${
                        item.available
                          ? 'bg-orange-600 hover:bg-orange-700'
                          : 'bg-green-600 hover:bg-green-700'
                      }`}
                    >
                      {togglingId === item.id
                        ? '...'
                        : item.available
                          ? 'Désactiver'
                          : 'Activer'}
                    </button>

                    {/* SUPPRIMER */}
                    <button
                      type="button"
                      onClick={() =>
                        handleDelete(item.id)
                      }
                      disabled={
                        deletingId === item.id ||
                        togglingId === item.id
                      }
                      className="col-span-2 rounded bg-red-600 px-3 py-2 text-xs font-semibold uppercase tracking-widest text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {deletingId === item.id
                        ? 'Suppression...'
                        : 'Supprimer'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  )
}
