import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// =====================================================
// SCHEMA CREATION MENU ITEM
// =====================================================

const menuItemSchema = z.object({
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

  chef: z.boolean().default(false),

  available: z.boolean().default(true),
});

// =====================================================
// GET /api/menu
// Récupérer les plats
// Public : nécessaire pour le site client
// =====================================================

export async function GET() {
  try {
    const menuItems = await prisma.menuItem.findMany({
      where: {
        available: true,
      },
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
          "public, no-store, no-cache, max-age=0, must-revalidate",
      },
    });
  } catch (error) {
    console.error("GET /api/menu error:", error);

    return NextResponse.json(
      {
        error: "Impossible de récupérer le menu",
      },
      {
        status: 500,
      }
    );
  }
}

// =====================================================
// POST /api/menu
// Ajouter un plat
// Réservé à l'administrateur
// =====================================================

export async function POST(request: Request) {
  try {
    // Vérification admin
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

    // Lire le body
    const body = await request.json();

    // Valider les données
    const result = menuItemSchema.safeParse(body);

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

    // Créer le plat
    const menuItem = await prisma.menuItem.create({
      data: {
        name: data.name,
        description: data.description,
        price: data.price,
        image: data.image,
        tags: data.tags,
        chef: data.chef,
        available: data.available,
        categoryId: data.categoryId,
      },
      include: {
        category: true,
      },
    });

    return NextResponse.json(
      {
        message: "Plat ajouté avec succès",
        menuItem,
      },
      {
        status: 201,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("POST /api/menu error:", error);

    return NextResponse.json(
      {
        error: "Impossible d'ajouter le plat",
      },
      {
        status: 500,
      }
    );
  }
}