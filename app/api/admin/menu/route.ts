import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import {
  databaseErrorResponse,
  errorResponse,
  NO_STORE_HEADERS,
} from "@/lib/api";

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
      return errorResponse("Non authentifié", 401);
    }

    // Récupérer tous les plats
    // disponibles ET indisponibles
    const menuItems = await prisma.menuItem.findMany({
      include: {
        category: true,
      },
      orderBy: {
        createdAt: "asc",
      },
    });

    return NextResponse.json(menuItems, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return databaseErrorResponse("GET /api/admin/menu", error);
  }
}
