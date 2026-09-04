'use client'

import Image from 'next/image'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowDown,
  ArrowRight,
  Check,
  Clock3,
  Flame,
  Leaf,
  MapPin,
  Menu,
  Star,
  Utensils,
  X,
} from 'lucide-react'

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

const categoryCards = [
  [
    'Entrées',
    'Petites assiettes à partager',
    'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=85',
  ],
  [
    'Tajines',
    'Le goût du temps long',
    'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=800&q=85',
  ],
  [
    'Grillades',
    'La flamme, notre signature',
    'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=85',
  ],
  [
    'Desserts',
    'Une fin tout en douceur',
    'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=800&q=85',
  ],
]

const gallery = [
  [
    'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1000&q=85',
    'Couscous Royal',
  ],
  [
    'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1000&q=85',
    'La table Dar Saveurs',
  ],
  [
    'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=1000&q=85',
    'Arrivage du jour',
  ],
  [
    'https://images.unsplash.com/photo-1515003197210-e0cd71810b5f?auto=format&fit=crop&w=1000&q=85',
    'Le geste du chef',
  ],
]

function Reveal({
  children,
  className = '',
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.7, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  )
}

export default function RestaurantSite() {
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState('Tous')
  const [selectedImage, setSelectedImage] = useState<string | null>(null)

  // --------------------------------------------------
  // MENU
  // --------------------------------------------------

  const [menuItems, setMenuItems] = useState<MenuItem[]>([])
  const [loadingMenu, setLoadingMenu] = useState(true)
  const [menuError, setMenuError] = useState('')

  // --------------------------------------------------
  // RESERVATION
  // --------------------------------------------------

  const [submitted, setSubmitted] = useState(false)
  const [loadingReservation, setLoadingReservation] = useState(false)
  const [reservationError, setReservationError] = useState('')
  const reservationSubmitting = useRef(false)

  const [reservationData, setReservationData] = useState({
    fullName: '',
    phone: '',
    email: '',
    guests: '',
    date: '',
    time: '',
    specialRequest: '',
  })

  // --------------------------------------------------
  // ENVOYER UNE DEMANDE DE RESERVATION
  // --------------------------------------------------

  const handleReservation = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault()

    if (reservationSubmitting.current) return
    reservationSubmitting.current = true

    setLoadingReservation(true)
    setReservationError('')
    setSubmitted(false)

    try {
      const response = await fetch('/api/reservations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(reservationData),
      })

      const data = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(
          data?.error ||
            'Une erreur est survenue lors de la réservation.'
        )
      }

      // La réservation est maintenant créée en PENDING
      setSubmitted(true)

      // Réinitialiser le formulaire
      setReservationData({
        fullName: '',
        phone: '',
        email: '',
        guests: '',
        date: '',
        time: '',
        specialRequest: '',
      })
    } catch (error) {
      console.error('Erreur réservation:', error)

      setReservationError(
        error instanceof Error
          ? error.message
          : 'Une erreur est survenue lors de la réservation.'
      )
    } finally {
      reservationSubmitting.current = false
      setLoadingReservation(false)
    }
  }

  // --------------------------------------------------
  // CHARGER LE MENU
  // --------------------------------------------------

  const loadMenu = useCallback(async () => {
    try {
      setLoadingMenu(true)
      setMenuError('')

      const response = await fetch('/api/menu', { cache: 'no-store' })
      const data = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(data?.error || 'Impossible de récupérer le menu')
      }

      if (!Array.isArray(data)) {
        throw new Error('Réponse du menu invalide')
      }

      setMenuItems(data as MenuItem[])
    } catch (error) {
      console.error('Erreur lors du chargement du menu:', error)
      setMenuError(
        error instanceof Error ? error.message : 'Impossible de charger le menu.'
      )
    } finally {
      setLoadingMenu(false)
    }
  }, [])

  useEffect(() => {
    void loadMenu()
  }, [loadMenu])

  const categories = [
    'Tous',
    ...Array.from(new Set(menuItems.map((item) => item.category.name))),
  ]

  const shownItems =
    filter === 'Tous'
      ? menuItems
      : menuItems.filter(
          (item) => item.category.name === filter
        )

  return (
    <div className="min-h-screen overflow-hidden bg-background text-foreground">
      {/* HEADER */}
      <header className="fixed inset-x-0 top-0 z-40 border-b border-white/10 bg-[#24130f]/35 text-white backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-10">
          <a
            href="#home"
            className="font-serif text-2xl tracking-[0.18em]"
          >
            DAR <span className="text-gold">SAVEURS</span>
          </a>

          <nav className="hidden items-center gap-8 text-[11px] uppercase tracking-[0.2em] lg:flex">
            <a href="#story" className="nav-link">
              Notre histoire
            </a>

            <a href="#menu" className="nav-link">
              La carte
            </a>

            <a href="#gallery" className="nav-link">
              Galerie
            </a>

            <a href="#reservation" className="nav-link">
              Réserver
            </a>

            <a href="#contact" className="nav-link">
              Contact
            </a>
          </nav>

          <a
            href="#reservation"
            className="hidden rounded-full bg-gold px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#24130f] transition-transform hover:scale-105 lg:block"
          >
            Book a table
          </a>

          <button
            aria-label="Ouvrir le menu"
            className="lg:hidden"
            onClick={() => setOpen(true)}
          >
            <Menu />
          </button>
        </div>
      </header>

      {/* MOBILE MENU */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            className="fixed inset-0 z-50 flex flex-col bg-burgundy p-7 text-white"
          >
            <button
              aria-label="Fermer le menu"
              className="ml-auto"
              onClick={() => setOpen(false)}
            >
              <X />
            </button>

            <div className="mt-16 flex flex-col gap-8 font-serif text-4xl">
              <a href="#story" onClick={() => setOpen(false)}>
                Notre histoire
              </a>

              <a href="#menu" onClick={() => setOpen(false)}>
                La carte
              </a>

              <a href="#gallery" onClick={() => setOpen(false)}>
                Galerie
              </a>

              <a
                href="#reservation"
                onClick={() => setOpen(false)}
              >
                Réserver
              </a>

              <a
                href="#contact"
                onClick={() => setOpen(false)}
              >
                Contact
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <main>
        {/* HERO */}
        <section
          id="home"
          className="relative flex min-h-[92svh] items-end bg-[#24130f] px-5 pb-20 pt-32 text-white lg:min-h-screen lg:px-10 lg:pb-28"
        >
          <Image
            src="https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=2200&q=90"
            alt="Table dressée dans une salle de restaurant chaleureuse"
            fill
            priority
            className="object-cover opacity-65"
            sizes="100vw"
          />

          <div className="hero-shade absolute inset-0" />

          <div className="relative mx-auto w-full max-w-7xl">
            <div className="max-w-3xl">
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3 }}
                className="mb-5 text-xs uppercase tracking-[0.3em] text-gold"
              >
                Cuisine algérienne contemporaine
              </motion.p>

              <motion.h1
                initial={{ opacity: 0, y: 25 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  delay: 0.45,
                  duration: 0.8,
                }}
                className="font-serif text-6xl leading-[.94] tracking-tight sm:text-8xl lg:text-[9rem]"
              >
                Tradition
                <br />
                <em className="text-gold">servie</em> avec élégance.
              </motion.h1>

              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.9 }}
                className="mt-8 max-w-md text-base leading-7 text-white/75"
              >
                Des saveurs authentiques, des produits choisis
                avec soin et une table inspirée par des
                générations de savoir-faire.
              </motion.p>

              <div className="mt-9 flex flex-wrap gap-3">
                <a
                  href="#menu"
                  className="rounded-full bg-gold px-6 py-4 text-xs font-semibold uppercase tracking-[0.15em] text-[#24130f] transition hover:bg-ivory"
                >
                  Découvrir la carte
                </a>

                <a
                  href="#reservation"
                  className="rounded-full border border-white/35 px-6 py-4 text-xs font-semibold uppercase tracking-[0.15em] transition hover:border-gold hover:text-gold"
                >
                  Réserver une table
                </a>
              </div>
            </div>
          </div>

          <a
            href="#story"
            className="absolute bottom-6 left-1/2 -translate-x-1/2 text-white/65"
            aria-label="Découvrir la suite"
          >
            <ArrowDown className="animate-bounce" size={18} />
          </a>
        </section>

        {/* STORY */}
        <section
          id="story"
          className="mx-auto grid max-w-7xl gap-12 px-5 py-24 lg:grid-cols-[1fr_0.9fr] lg:items-center lg:gap-24 lg:px-10 lg:py-36"
        >
          <Reveal>
            <div className="relative ml-5 aspect-[4/5] max-w-md">
              <Image
                src="https://images.unsplash.com/photo-1515003197210-e0cd71810b5f?auto=format&fit=crop&w=1000&q=85"
                alt="Chef préparant des ingrédients frais"
                fill
                className="object-cover"
                sizes="(max-width: 1024px) 90vw, 40vw"
              />

              <div className="absolute -bottom-5 -left-5 h-32 w-32 border-b border-l border-gold/70" />
            </div>
          </Reveal>

          <Reveal>
            <p className="eyebrow">Notre histoire</p>

            <h2 className="section-title">
              Une cuisine inspirée par la tradition
            </h2>

            <p className="mt-6 leading-8 text-muted-foreground">
              Chez Dar Saveurs, chaque assiette raconte une
              histoire. Nous revisitons les recettes qui nous ont
              accompagnés, en respectant leur âme et en célébrant
              la richesse des produits d&apos;ici.
            </p>

            <p className="mt-5 leading-8 text-muted-foreground">
              Une cuisine généreuse, sincère et vivante, où la
              précision contemporaine rencontre le goût du
              partage.
            </p>

            <div className="mt-8 flex items-center gap-4 font-serif text-2xl text-burgundy">
              <span className="h-px w-14 bg-gold" />
              Le chef Amine
            </div>
          </Reveal>
        </section>

        {/* CATEGORY CARDS */}
        <section className="bg-sand py-24 lg:py-32">
          <Reveal>
            <div className="mx-auto max-w-7xl px-5 lg:px-10">
              <p className="eyebrow">À la découverte</p>

              <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
                <h2 className="section-title max-w-xl">
                  Explorez notre carte
                </h2>

                <p className="max-w-sm leading-7 text-muted-foreground">
                  De l&apos;entrée au dessert, des assiettes pensées
                  pour être dégustées et partagées.
                </p>
              </div>

              <div className="mt-12 flex gap-5 overflow-x-auto pb-4 lg:grid lg:grid-cols-4 lg:overflow-visible">
                {categoryCards.map(([name, desc, image]) => (
                  <a
                    href="#menu"
                    key={name}
                    className="group relative min-w-[260px] overflow-hidden rounded-sm bg-burgundy text-white lg:min-w-0"
                  >
                    <div className="relative aspect-[4/5]">
                      <Image
                        src={image}
                        alt={name}
                        fill
                        className="object-cover opacity-75 transition duration-700 group-hover:scale-110"
                        sizes="(max-width: 1024px) 260px, 25vw"
                      />

                      <div className="absolute inset-0 bg-gradient-to-t from-[#24130f] via-transparent to-transparent" />

                      <div className="absolute inset-x-5 bottom-5">
                        <h3 className="font-serif text-3xl">
                          {name}
                        </h3>

                        <p className="mt-1 text-sm text-white/70">
                          {desc}
                        </p>

                        <ArrowRight
                          className="mt-5 text-gold transition group-hover:translate-x-2"
                          size={18}
                        />
                      </div>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          </Reveal>
        </section>

        {/* MENU */}
        <section
          id="menu"
          className="mx-auto max-w-7xl px-5 py-24 lg:px-10 lg:py-36"
        >
          <Reveal>
            <p className="eyebrow">Nos incontournables</p>

            <h2 className="section-title">Le goût du vrai</h2>

            <div className="mt-10 flex gap-2 overflow-x-auto border-b border-border pb-4">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setFilter(cat)}
                  className={`whitespace-nowrap rounded-full px-4 py-2 text-xs uppercase tracking-[0.12em] transition ${
                    filter === cat
                      ? 'bg-burgundy text-white'
                      : 'text-muted-foreground hover:bg-sand'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {loadingMenu && (
              <div className="mt-10 text-sm text-muted-foreground">
                Chargement du menu...
              </div>
            )}

            {menuError && (
              <div className="mt-10 flex items-center gap-4 text-sm text-red-700">
                <span>{menuError}</span>
                <button
                  type="button"
                  onClick={() => void loadMenu()}
                  className="underline underline-offset-4"
                >
                  Réessayer
                </button>
              </div>
            )}

            {!loadingMenu &&
              !menuError &&
              shownItems.length === 0 && (
                <div className="mt-10 text-sm text-muted-foreground">
                  Aucun plat disponible dans cette catégorie.
                </div>
              )}

            {!loadingMenu &&
              !menuError &&
              shownItems.length > 0 && (
                <motion.div
                  layout
                  className="mt-10 grid gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3"
                >
                  {shownItems.map((item) => (
                    <motion.article
                      layout
                      key={item.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="group"
                    >
                      <div className="relative aspect-[1.25] overflow-hidden rounded-sm bg-sand">
                        <Image
                          src={item.image}
                          alt={item.name}
                          fill
                          className="object-cover transition duration-700 group-hover:scale-105"
                          sizes="(max-width: 768px) 100vw, 33vw"
                        />

                        {item.chef && (
                          <span className="absolute left-4 top-4 bg-gold px-3 py-1 text-[10px] font-semibold uppercase tracking-widest text-[#24130f]">
                            Chef&apos;s choice
                          </span>
                        )}
                      </div>

                      <div className="mt-4 flex items-start justify-between gap-4">
                        <div>
                          <h3 className="font-serif text-2xl text-burgundy">
                            {item.name}
                          </h3>

                          <p className="mt-1 max-w-xs text-sm leading-6 text-muted-foreground">
                            {item.description}
                          </p>

                          <div className="mt-3 flex gap-2 text-[10px] uppercase tracking-wider text-burgundy/65">
                            {item.tags.length > 0 && (
                              <span>{item.tags[0]}</span>
                            )}

                            {item.chef && (
                              <span className="flex items-center gap-1">
                                <Flame size={12} />
                                Recommandé
                              </span>
                            )}
                          </div>
                        </div>

                        <span className="whitespace-nowrap font-mono text-sm text-burgundy">
                          {item.price.toLocaleString('fr-FR')} DA
                        </span>
                      </div>
                    </motion.article>
                  ))}
                </motion.div>
              )}
          </Reveal>
        </section>

        {/* CHEF SPECIAL */}
        <section className="bg-burgundy px-5 py-24 text-white lg:px-10 lg:py-32">
          <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-2 lg:gap-20">
            <Reveal>
              <div className="relative aspect-square overflow-hidden">
                <Image
                  src="https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1400&q=90"
                  alt="Couscous royal, spécialité du chef"
                  fill
                  className="object-cover"
                  sizes="(max-width: 1024px) 100vw, 50vw"
                />

                <div className="absolute inset-4 border border-gold/45" />
              </div>
            </Reveal>

            <Reveal>
              <p className="eyebrow text-gold">
                Chef&apos;s special
              </p>

              <h2 className="section-title text-white">
                Une assiette qui
                <br />
                <em className="text-gold">rassemble.</em>
              </h2>

              <h3 className="mt-8 font-serif text-3xl">
                Couscous Royal Dar Saveurs
              </h3>

              <p className="mt-4 max-w-md leading-8 text-white/65">
                Semoule roulée à la main, légumes de saison, agneau
                confit et bouillon parfumé. Une recette de famille,
                préparée avec patience pour les grandes tablées.
              </p>

              <div className="mt-8 flex items-center gap-8">
                <span className="font-mono text-gold">
                  1 850 DA
                </span>

                <a
                  href="#reservation"
                  className="flex items-center gap-3 text-xs uppercase tracking-widest text-gold"
                >
                  Découvrir ce plat
                  <ArrowRight size={16} />
                </a>
              </div>
            </Reveal>
          </div>
        </section>

        {/* EXPERIENCE */}
        <section className="bg-ivory px-5 py-24 lg:px-10 lg:py-32">
          <Reveal>
            <div className="mx-auto max-w-7xl">
              <div className="mb-12 max-w-xl">
                <p className="eyebrow">L&apos;expérience</p>

                <h2 className="section-title">
                  Bien plus qu&apos;un repas
                </h2>
              </div>

              <div className="grid gap-px overflow-hidden rounded-sm bg-border md:grid-cols-3">
                {[
                  [
                    '01',
                    'Authenticité',
                    'Des recettes transmises, préparées avec des ingrédients choisis chaque matin.',
                    Utensils,
                  ],
                  [
                    '02',
                    'Chaleur',
                    'Une maison accueillante où chaque table devient un souvenir.',
                    Star,
                  ],
                  [
                    '03',
                    'Fraîcheur',
                    'Le marché, les saisons et le respect du produit au centre de notre cuisine.',
                    Leaf,
                  ],
                ].map(([num, title, desc, Icon]) => (
                  <div
                    key={title as string}
                    className="bg-ivory p-8 lg:p-10"
                  >
                    <span className="font-mono text-sm text-gold">
                      {num as string}
                    </span>

                    <Icon
                      className="my-10 text-burgundy"
                      size={24}
                      strokeWidth={1.5}
                    />

                    <h3 className="font-serif text-3xl text-burgundy">
                      {title as string}
                    </h3>

                    <p className="mt-4 leading-7 text-muted-foreground">
                      {desc as string}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>
        </section>

        {/* GALLERY */}
        <section
          id="gallery"
          className="mx-auto max-w-7xl px-5 py-24 lg:px-10 lg:py-32"
        >
          <Reveal>
            <div className="flex items-end justify-between">
              <div>
                <p className="eyebrow">
                  L&apos;œil de Dar Saveurs
                </p>

                <h2 className="section-title">
                  À table, en images
                </h2>
              </div>

              <p className="hidden text-sm text-muted-foreground md:block">
                Une cuisine qui se regarde
                <br />
                avant de se déguster.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-2 gap-3 md:grid-cols-4">
              {gallery.map(([src, alt], i) => (
                <button
                  key={src}
                  onClick={() => setSelectedImage(src)}
                  className={`group relative overflow-hidden ${
                    i === 1 ? 'md:mt-12' : ''
                  } ${
                    i === 3 ? 'md:-mt-8' : ''
                  } aspect-[3/4]`}
                >
                  <Image
                    src={src}
                    alt={alt}
                    fill
                    className="object-cover transition duration-700 group-hover:scale-110"
                    sizes="(max-width: 768px) 50vw, 25vw"
                  />

                  <span className="absolute inset-0 flex items-end bg-gradient-to-t from-[#24130f]/65 to-transparent p-4 text-left text-xs uppercase tracking-wider text-white opacity-0 transition group-hover:opacity-100">
                    {alt}
                  </span>
                </button>
              ))}
            </div>
          </Reveal>
        </section>

        {/* GALLERY MODAL */}
        <AnimatePresence>
          {selectedImage && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#24130f]/95 p-5"
              onClick={() => setSelectedImage(null)}
            >
              <button
                aria-label="Fermer la galerie"
                className="absolute right-6 top-6 text-white"
                onClick={(e) => {
                  e.stopPropagation()
                  setSelectedImage(null)
                }}
              >
                <X />
              </button>

              <Image
                src={selectedImage}
                alt="Image agrandie de la galerie"
                width={1400}
                height={1000}
                className="max-h-[85vh] w-auto object-contain"
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* RESERVATION */}
        <section
          id="reservation"
          className="bg-sand px-5 py-24 lg:px-10 lg:py-32"
        >
          <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[.8fr_1.2fr] lg:items-center">
            <Reveal>
              <p className="eyebrow">
                Votre table vous attend
              </p>

              <h2 className="section-title">
                Réservez
                <br />
                un moment précieux.
              </h2>

              <p className="mt-6 max-w-sm leading-7 text-muted-foreground">
                Créez des souvenirs autour d&apos;une cuisine généreuse
                et d&apos;un service attentif.
              </p>

              <div className="mt-10 space-y-4 text-sm text-muted-foreground">
                <p className="flex items-center gap-3">
                  <Clock3
                    size={17}
                    className="text-burgundy"
                  />
                  Lun–Jeu 11:30–23:00 · Ven–Sam jusqu&apos;à minuit
                </p>

                <p className="flex items-center gap-3">
                  <MapPin
                    size={17}
                    className="text-burgundy"
                  />
                  12, rue des Orangers, Alger
                </p>
              </div>
            </Reveal>

            <Reveal>
              <form
                onSubmit={handleReservation}
                className="grid gap-4 bg-ivory p-6 shadow-sm md:grid-cols-2 lg:p-10"
              >
                {/* NOM */}
                <label className="grid gap-2 text-xs uppercase tracking-widest text-muted-foreground">
                  Nom complet

                  <input
                    required
                    type="text"
                    value={reservationData.fullName}
                    onChange={(e) => {
                      setReservationData((previous) => ({
                        ...previous,
                        fullName: e.target.value,
                      }))
                      setSubmitted(false)
                      setReservationError('')
                    }}
                    placeholder="Votre nom"
                    className="h-12 border-b border-border bg-transparent px-1 text-sm tracking-normal text-foreground outline-none transition focus:border-burgundy"
                  />
                </label>

                {/* TELEPHONE */}
                <label className="grid gap-2 text-xs uppercase tracking-widest text-muted-foreground">
                  Téléphone

                  <input
                    required
                    type="tel"
                    value={reservationData.phone}
                    onChange={(e) => {
                      setReservationData((previous) => ({
                        ...previous,
                        phone: e.target.value,
                      }))
                      setSubmitted(false)
                      setReservationError('')
                    }}
                    placeholder="+213..."
                    className="h-12 border-b border-border bg-transparent px-1 text-sm tracking-normal text-foreground outline-none transition focus:border-burgundy"
                  />
                </label>

                {/* EMAIL */}
                <label className="grid gap-2 text-xs uppercase tracking-widest text-muted-foreground">
                  Email

                  <input
                    required
                    type="email"
                    value={reservationData.email}
                    onChange={(e) => {
                      setReservationData((previous) => ({
                        ...previous,
                        email: e.target.value,
                      }))
                      setSubmitted(false)
                      setReservationError('')
                    }}
                    placeholder="vous@example.com"
                    className="h-12 border-b border-border bg-transparent px-1 text-sm tracking-normal text-foreground outline-none transition focus:border-burgundy"
                  />
                </label>

                {/* NOMBRE DE CONVIVES */}
                <label className="grid gap-2 text-xs uppercase tracking-widest text-muted-foreground">
                  Nombre de convives

                  <input
                    required
                    type="number"
                    min="1"
                    max="30"
                    value={reservationData.guests}
                    onChange={(e) => {
                      setReservationData((previous) => ({
                        ...previous,
                        guests: e.target.value,
                      }))
                      setSubmitted(false)
                      setReservationError('')
                    }}
                    placeholder="2"
                    className="h-12 border-b border-border bg-transparent px-1 text-sm tracking-normal text-foreground outline-none transition focus:border-burgundy"
                  />
                </label>

                {/* DATE */}
                <label className="grid gap-2 text-xs uppercase tracking-widest text-muted-foreground">
                  Date

                  <input
                    required
                    type="date"
                    value={reservationData.date}
                    onChange={(e) => {
                      setReservationData((previous) => ({
                        ...previous,
                        date: e.target.value,
                      }))
                      setSubmitted(false)
                      setReservationError('')
                    }}
                    className="h-12 border-b border-border bg-transparent px-1 text-sm tracking-normal text-foreground outline-none transition focus:border-burgundy"
                  />
                </label>

                {/* HEURE */}
                <label className="grid gap-2 text-xs uppercase tracking-widest text-muted-foreground">
                  Heure

                  <input
                    required
                    type="time"
                    value={reservationData.time}
                    onChange={(e) => {
                      setReservationData((previous) => ({
                        ...previous,
                        time: e.target.value,
                      }))
                      setSubmitted(false)
                      setReservationError('')
                    }}
                    className="h-12 border-b border-border bg-transparent px-1 text-sm tracking-normal text-foreground outline-none transition focus:border-burgundy"
                  />
                </label>

                {/* DEMANDE SPECIALE */}
                <label className="grid gap-2 text-xs uppercase tracking-widest text-muted-foreground md:col-span-2">
                  Demande spéciale

                  <textarea
                    rows={3}
                    value={reservationData.specialRequest}
                    onChange={(e) => {
                      setReservationData((previous) => ({
                        ...previous,
                        specialRequest: e.target.value,
                      }))
                      setSubmitted(false)
                      setReservationError('')
                    }}
                    placeholder="Une demande particulière ?"
                    className="resize-none border-b border-border bg-transparent px-1 py-2 text-sm normal-case tracking-normal text-foreground outline-none transition focus:border-burgundy"
                  />
                </label>

                {/* ERREUR */}
                {reservationError && (
                  <div className="md:col-span-2 rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {reservationError}
                  </div>
                )}

                {/* SUCCES */}
                {submitted && (
                  <div className="flex items-start gap-3 rounded-sm bg-green-50 px-4 py-4 text-sm text-green-700 md:col-span-2">
                    <Check
                      size={18}
                      className="mt-0.5 shrink-0"
                    />

                    <div>
                      <p className="font-semibold">
                        Votre demande de réservation a bien été envoyée.
                      </p>

                      <p className="mt-1 leading-6">
                        Elle est actuellement en attente de confirmation
                        du restaurant. Vous recevrez un email dès que
                        votre réservation sera confirmée ou annulée.
                      </p>
                    </div>
                  </div>
                )}

                {/* BOUTON */}
                <button
                  type="submit"
                  disabled={loadingReservation}
                  className="mt-3 flex h-14 items-center justify-center gap-3 bg-burgundy text-xs font-semibold uppercase tracking-widest text-white transition hover:bg-[#431b21] disabled:cursor-not-allowed disabled:opacity-60 md:col-span-2"
                >
                  {loadingReservation ? (
                    'Envoi en cours...'
                  ) : submitted ? (
                    <>
                      <Check size={17} />
                      Demande envoyée
                    </>
                  ) : (
                    'Envoyer ma demande'
                  )}
                </button>
              </form>
            </Reveal>
          </div>
        </section>

        {/* TESTIMONIAL */}
        <section className="bg-ivory px-5 py-24 lg:px-10 lg:py-32">
          <Reveal>
            <div className="mx-auto max-w-4xl text-center">
              <p className="eyebrow">Ils en parlent</p>

              <div className="mt-8 text-3xl text-gold">
                ★★★★★
              </div>

              <blockquote className="mt-5 font-serif text-3xl leading-tight text-burgundy md:text-5xl">
                “Une expérience exceptionnelle. Le goût
                d&apos;une cuisine familiale, avec une présentation
                d&apos;une élégance rare.”
              </blockquote>

              <p className="mt-8 text-xs uppercase tracking-[0.2em] text-muted-foreground">
                — Sarah B., cliente fidèle
              </p>
            </div>
          </Reveal>
        </section>
      </main>

      {/* FOOTER */}
      <footer
        id="contact"
        className="bg-[#24130f] px-5 py-16 text-white lg:px-10 lg:py-20"
      >
        <div className="mx-auto grid max-w-7xl gap-12 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
          <div>
            <div className="font-serif text-3xl tracking-[0.15em]">
              DAR <span className="text-gold">SAVEURS</span>
            </div>

            <p className="mt-5 max-w-xs text-sm leading-7 text-white/55">
              Une cuisine de caractère, une maison de cœur.
              Tradition servie avec élégance.
            </p>
          </div>

          <div>
            <h3 className="footer-title">Navigation</h3>

            <div className="mt-5 grid gap-3 text-sm text-white/60">
              <a href="#story">Notre histoire</a>
              <a href="#menu">La carte</a>
              <a href="#gallery">Galerie</a>
              <a href="#reservation">Réserver</a>
            </div>
          </div>

          <div>
            <h3 className="footer-title">Nous trouver</h3>

            <p className="mt-5 text-sm leading-7 text-white/60">
              12, rue des Orangers
              <br />
              Alger, Algérie
              <br />
              <span className="text-gold">
                +213 555 12 34 56
              </span>
            </p>
          </div>

          <div>
            <h3 className="footer-title">
              La maison dans votre boîte
            </h3>

            <p className="mt-5 text-sm leading-7 text-white/60">
              Recevez nos nouveautés et invitations privées.
            </p>

            <div className="mt-4 flex border-b border-white/25 pb-2">
              <input
                aria-label="Votre adresse email"
                placeholder="Votre email"
                className="w-full bg-transparent text-sm outline-none placeholder:text-white/35"
              />

              <button aria-label="S'inscrire">
                <ArrowRight
                  className="text-gold"
                  size={18}
                />
              </button>
            </div>
          </div>
        </div>

        <div className="mx-auto mt-16 flex max-w-7xl flex-col justify-between gap-4 border-t border-gold/30 pt-6 text-[10px] uppercase tracking-widest text-white/40 md:flex-row">
          <span>
            © 2026 Dar Saveurs. Tous droits réservés.
          </span>

          <span>
            Instagram · Facebook · WhatsApp
          </span>
        </div>
      </footer>
    </div>
  )
}
