import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import {
  databaseErrorResponse,
  errorResponse,
  NO_STORE_HEADERS,
  readJson,
} from "@/lib/api";
import { createMenuItemSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const menuItems = await prisma.menuItem.findMany({
      where: { available: true },
      include: { category: true },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json(menuItems, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return databaseErrorResponse("GET /api/menu", error);
  }
}

export async function POST(request: Request) {
  let admin;
  try {
    admin = await getCurrentAdmin();
  } catch (error) {
    return databaseErrorResponse("POST /api/menu authentication", error);
  }

  if (!admin) {
    return errorResponse("Non authentifié", 401);
  }

  const body = await readJson(request);
  if (!body.ok) return body.response;

  const result = createMenuItemSchema.safeParse(body.data);
  if (!result.success) {
    return errorResponse(
      "Données du plat invalides",
      400,
      result.error.flatten()
    );
  }

  try {
    const category = await prisma.category.findUnique({
      where: { id: result.data.categoryId },
      select: { id: true },
    });

    if (!category) {
      return errorResponse("Catégorie introuvable", 404);
    }

    const menuItem = await prisma.menuItem.create({
      data: result.data,
      include: { category: true },
    });

    return NextResponse.json(
      { message: "Plat ajouté avec succès", menuItem },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return databaseErrorResponse("POST /api/menu", error);
  }
}
