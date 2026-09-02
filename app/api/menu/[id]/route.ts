import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";

// =====================================================
// SCHEMA DE MODIFICATION
// =====================================================

const updateMenuItemSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Le nom du plat est trop court")
    .max(100, "Le nom du plat est trop long"),

  description: z
    .string()
    .trim()
    .min(5, "La description est trop courte")
    .max(1000, "La description est trop longue"),

  price: z
    .coerce
    .number()
    .int()
    .min(0, "Le prix doit être positif"),

  image: z
    .string()
    .trim()
    .url("L'URL de l'image est invalide"),

  tags: z
    .array(z.string().trim().min(1))
    .default([]),

  categoryId: z
    .string()
    .min(1, "La catégorie est obligatoire"),

  chef: z.boolean(),

  available: z.boolean(),
});

// =====================================================
// PATCH /api/menu/:id
// Modifier un plat
// =====================================================

export async function PATCH(
  request: Request,
  context: {
    params: Promise<{
      id: string;
    }>;
  }
) {
  try {
    // Vérifier l'administrateur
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

    const { id } = await context.params;

    // Lire les données
    const body = await request.json();

    // Valider les données
    const result = updateMenuItemSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        {
          error: "Données du plat invalides",
          details: result.error.flatten(),
        },
        {
          status: 400,
        }
      );
    }

    const data = result.data;

    // Vérifier que le plat existe
    const existingMenuItem =
      await prisma.menuItem.findUnique({
        where: {
          id,
        },
      });

    if (!existingMenuItem) {
      return NextResponse.json(
        {
          error: "Plat introuvable",
        },
        {
          status: 404,
        }
      );
    }

    // Vérifier que la catégorie existe
    const category = await prisma.category.findUnique({
      where: {
        id: data.categoryId,
      },
    });

    if (!category) {
      return NextResponse.json(
        {
          error: "Catégorie introuvable",
        },
        {
          status: 404,
        }
      );
    }

    // Mise à jour
    const menuItem = await prisma.menuItem.update({
      where: {
        id,
      },
      data: {
        name: data.name,
        description: data.description,
        price: data.price,
        image: data.image,
        tags: data.tags,
        categoryId: data.categoryId,
        chef: data.chef,
        available: data.available,
      },
      include: {
        category: true,
      },
    });

    return NextResponse.json({
      message: "Plat modifié avec succès",
      menuItem,
    });
  } catch (error) {
    console.error(
      "PATCH /api/menu/[id] error:",
      error
    );

    return NextResponse.json(
      {
        error: "Impossible de modifier le plat",
      },
      {
        status: 500,
      }
    );
  }
}

// =====================================================
// DELETE /api/menu/:id
// Supprimer un plat
// =====================================================

export async function DELETE(
  request: Request,
  context: {
    params: Promise<{
      id: string;
    }>;
  }
) {
  try {
    // Vérifier l'administrateur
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

    const { id } = await context.params;

    // Vérifier que le plat existe
    const existingMenuItem =
      await prisma.menuItem.findUnique({
        where: {
          id,
        },
      });

    if (!existingMenuItem) {
      return NextResponse.json(
        {
          error: "Plat introuvable",
        },
        {
          status: 404,
        }
      );
    }

    // Suppression
    await prisma.menuItem.delete({
      where: {
        id,
      },
    });

    return NextResponse.json({
      message: "Plat supprimé avec succès",
    });
  } catch (error) {
    console.error(
      "DELETE /api/menu/[id] error:",
      error
    );

    return NextResponse.json(
      {
        error: "Impossible de supprimer le plat",
      },
      {
        status: 500,
      }
    );
  }
}