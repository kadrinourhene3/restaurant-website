import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const reservationSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Le nom doit contenir au moins 2 caractères")
    .max(100, "Le nom est trop long"),

  phone: z
    .string()
    .trim()
    .min(8, "Numéro de téléphone invalide")
    .max(30, "Numéro de téléphone invalide"),

  email: z
    .string()
    .trim()
    .email("Adresse email invalide")
    .max(150, "Adresse email trop longue"),

  guests: z.coerce
    .number()
    .int()
    .min(1, "Le nombre de convives doit être au moins 1")
    .max(30, "Le nombre de convives ne peut pas dépasser 30"),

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

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const result = reservationSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        {
          error: "Données invalides",
          details: result.error.flatten(),
        },
        { status: 400 }
      );
    }

    const data = result.data;

    // Vérification de la date
    const reservationDate = new Date(`${data.date}T00:00:00`);

    if (Number.isNaN(reservationDate.getTime())) {
      return NextResponse.json(
        {
          error: "Date invalide",
        },
        { status: 400 }
      );
    }

    // Vérification que la date n'est pas dans le passé
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (reservationDate < today) {
      return NextResponse.json(
        {
          error: "La date de réservation ne peut pas être dans le passé",
        },
        { status: 400 }
      );
    }

    // Création de la réservation
    const reservation = await prisma.reservation.create({
      data: {
        fullName: data.fullName,
        phone: data.phone,
        email: data.email,
        guests: data.guests,
        date: reservationDate,
        time: data.time,
        specialRequest:
          data.specialRequest && data.specialRequest.trim() !== ""
            ? data.specialRequest.trim()
            : null,
      },
    });

    return NextResponse.json(
      {
        message: "Réservation enregistrée avec succès",
        reservation: {
          id: reservation.id,
          fullName: reservation.fullName,
          email: reservation.email,
          guests: reservation.guests,
          date: reservation.date,
          time: reservation.time,
          status: reservation.status,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/reservations error:", error);

    return NextResponse.json(
      {
        error: "Une erreur interne est survenue",
      },
      { status: 500 }
    );
  }
}