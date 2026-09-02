import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";

// Cette route contient des données privées.
// On veut toujours exécuter la requête à la demande.
export const dynamic = "force-dynamic";
export const revalidate = 0;

const reservationSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Le nom est trop court")
    .max(100, "Le nom est trop long"),

  phone: z
    .string()
    .trim()
    .min(8, "Numéro de téléphone invalide")
    .max(30, "Numéro de téléphone invalide"),

  email: z
    .string()
    .trim()
    .email("Email invalide")
    .max(150, "Email trop long"),

  guests: z
    .coerce
    .number()
    .int()
    .min(1, "Le nombre de convives doit être au moins 1")
    .max(30, "Le nombre maximum de convives est 30"),

  date: z
    .string()
    .min(1, "La date est obligatoire"),

  time: z
    .string()
    .min(1, "L'heure est obligatoire"),

  specialRequest: z
    .string()
    .trim()
    .max(1000, "La demande spéciale est trop longue")
    .optional()
    .or(z.literal("")),
});

// =====================================================
// POST /api/reservations
// Créer une réservation
// Accessible aux visiteurs du site
// =====================================================

export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Validation des données
    const result = reservationSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        {
          error: "Données invalides",
          details: result.error.flatten(),
        },
        {
          status: 400,
        }
      );
    }

    const data = result.data;

    // Création de la date
    const reservationDate = new Date(
      `${data.date}T00:00:00`
    );

    if (Number.isNaN(reservationDate.getTime())) {
      return NextResponse.json(
        {
          error: "Date invalide",
        },
        {
          status: 400,
        }
      );
    }

    // Vérifier que la date n'est pas dans le passé
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (reservationDate < today) {
      return NextResponse.json(
        {
          error: "La date ne peut pas être dans le passé",
        },
        {
          status: 400,
        }
      );
    }

    // Création de la réservation dans PostgreSQL
    const reservation = await prisma.reservation.create({
      data: {
        fullName: data.fullName,
        phone: data.phone,
        email: data.email,
        guests: data.guests,
        date: reservationDate,
        time: data.time,
        specialRequest:
          data.specialRequest?.trim() || null,
      },
    });

    return NextResponse.json(
      {
        message: "Réservation enregistrée avec succès",
        reservation,
      },
      {
        status: 201,
      }
    );
  } catch (error) {
    console.error(
      "POST /api/reservations error:",
      error
    );

    return NextResponse.json(
      {
        error: "Une erreur interne est survenue",
      },
      {
        status: 500,
      }
    );
  }
}

// =====================================================
// GET /api/reservations
// Récupérer toutes les réservations
// Réservé à l'administrateur
// =====================================================

export async function GET() {
  try {
    // Vérifier l'authentification administrateur
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        {
          error: "Non autorisé",
        },
        {
          status: 401,
          headers: {
            "Cache-Control":
              "private, no-store, no-cache, max-age=0, must-revalidate",
          },
        }
      );
    }

    // Récupérer les réservations
    const reservations =
      await prisma.reservation.findMany({
        orderBy: [
          {
            date: "asc",
          },
          {
            time: "asc",
          },
        ],
      });

    return NextResponse.json(
      reservations,
      {
        headers: {
          "Cache-Control":
            "private, no-store, no-cache, max-age=0, must-revalidate",
        },
      }
    );
  } catch (error) {
    console.error(
      "GET /api/reservations error:",
      error
    );

    return NextResponse.json(
      {
        error:
          "Impossible de récupérer les réservations",
      },
      {
        status: 500,
      }
    );
  }
}