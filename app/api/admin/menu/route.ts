import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// =====================================================
// GET /api/admin/menu
// Récupérer TOUS les plats
// Réservé à l'administrateur
// =====================================================

export async function GET() {
  try {
    // Vérifier l'authentification admin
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

    // Récupérer tous les plats
    // y compris les plats indisponibles
    const menuItems = await prisma.menuItem.findMany({
      include: {
        category: true,
      },
      orderBy: {
        createdAt: "asc",
      },
    });

    return NextResponse.json(menuItems, {
      headers: {
        "Cache-Control":
          "private, no-store, no-cache, max-age=0, must-revalidate",
      },
    });
  } catch (error) {
    console.error(
      "GET /api/admin/menu error:",
      error
    );

    return NextResponse.json(
      {
        error: "Impossible de récupérer le menu admin",
      },
      {
        status: 500,
      }
    );
  }
}