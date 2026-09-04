import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import {
  databaseErrorResponse,
  errorCode,
  errorResponse,
  NO_STORE_HEADERS,
  readJson,
} from "@/lib/api";
import { resourceIdSchema, updateMenuItemSchema } from "@/lib/validation";

type MenuRouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: MenuRouteContext) {
  let admin;
  try {
    admin = await getCurrentAdmin();
  } catch (error) {
    return databaseErrorResponse("PATCH /api/menu/[id] authentication", error);
  }
  if (!admin) return errorResponse("Non authentifié", 401);

  const idResult = resourceIdSchema.safeParse((await context.params).id);
  if (!idResult.success) return errorResponse("Identifiant du plat invalide", 400);

  const body = await readJson(request);
  if (!body.ok) return body.response;

  const result = updateMenuItemSchema.safeParse(body.data);
  if (!result.success) {
    return errorResponse(
      "Données du plat invalides",
      400,
      result.error.flatten()
    );
  }

  try {
    if (result.data.categoryId) {
      const category = await prisma.category.findUnique({
        where: { id: result.data.categoryId },
        select: { id: true },
      });

      if (!category) return errorResponse("Catégorie introuvable", 404);
    }

    const menuItem = await prisma.menuItem.update({
      where: { id: idResult.data },
      data: result.data,
      include: { category: true },
    });

    return NextResponse.json(
      { message: "Plat modifié avec succès", menuItem },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    if (errorCode(error) === "P2025") return errorResponse("Plat introuvable", 404);
    return databaseErrorResponse("PATCH /api/menu/[id]", error);
  }
}

export async function DELETE(_request: Request, context: MenuRouteContext) {
  let admin;
  try {
    admin = await getCurrentAdmin();
  } catch (error) {
    return databaseErrorResponse("DELETE /api/menu/[id] authentication", error);
  }
  if (!admin) return errorResponse("Non authentifié", 401);

  const idResult = resourceIdSchema.safeParse((await context.params).id);
  if (!idResult.success) return errorResponse("Identifiant du plat invalide", 400);

  try {
    await prisma.menuItem.delete({ where: { id: idResult.data } });

    return NextResponse.json(
      { message: "Plat supprimé avec succès" },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    if (errorCode(error) === "P2025") return errorResponse("Plat introuvable", 404);
    return databaseErrorResponse("DELETE /api/menu/[id]", error);
  }
}
