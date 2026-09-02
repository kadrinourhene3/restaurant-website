import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";

const updateReservationSchema = z.object({
  status: z.enum([
    "PENDING",
    "CONFIRMED",
    "CANCELLED",
    "COMPLETED",
  ]),
});

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

// =====================================================
// PATCH /api/reservations/:id
// Modifier le statut d'une réservation
// =====================================================

export async function PATCH(
  request: Request,
  context: RouteContext
) {
  try {
    // Vérifier que l'utilisateur est connecté
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json(
        {
          error: "Non autorisé",
        },
        {
          status: 401,
        }
      );
    }

    // Récupérer l'ID
    const { id } = await context.params;

    // Lire le body
    const body = await request.json();

    // Valider le statut
    const result = updateReservationSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        {
          error: "Statut invalide",
        },
        {
          status: 400,
        }
      );
    }

    // Vérifier que la réservation existe
    const existingReservation =
      await prisma.reservation.findUnique({
        where: {
          id,
        },
      });

    if (!existingReservation) {
      return NextResponse.json(
        {
          error: "Réservation introuvable",
        },
        {
          status: 404,
        }
      );
    }

    // Mettre à jour le statut
    const reservation = await prisma.reservation.update({
      where: {
        id,
      },
      data: {
        status: result.data.status,
      },
    });

    return NextResponse.json({
      message: "Statut de la réservation mis à jour",
      reservation,
    });
  } catch (error) {
    console.error(
      "PATCH /api/reservations/[id] error:",
      error
    );

    return NextResponse.json(
      {
        error: "Impossible de modifier la réservation",
      },
      {
        status: 500,
      }
    );
  }
}