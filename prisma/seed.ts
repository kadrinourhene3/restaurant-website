import "dotenv/config";
import { PrismaClient } from "../lib/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not defined");
}

const adapter = new PrismaPg({
  connectionString,
});

const prisma = new PrismaClient({
  adapter,
});

async function main() {
  console.log("🌱 Starting database seed...");

  // --------------------------------------------------
  // 1. Création des catégories
  // --------------------------------------------------

  const categories = [
    {
      name: "Entrées",
      slug: "entrees",
    },
    {
      name: "Traditionnels",
      slug: "traditionnels",
    },
    {
      name: "Grillades",
      slug: "grillades",
    },
    {
      name: "Poissons",
      slug: "poissons",
    },
    {
      name: "Desserts",
      slug: "desserts",
    },
    {
      name: "Boissons",
      slug: "boissons",
    },
  ];

  for (const category of categories) {
    await prisma.category.upsert({
      where: {
        slug: category.slug,
      },
      update: {
        name: category.name,
      },
      create: {
        name: category.name,
        slug: category.slug,
      },
    });
  }

  console.log("✅ Categories created");

  // --------------------------------------------------
  // 2. Récupération des catégories
  // --------------------------------------------------

  const allCategories = await prisma.category.findMany();

  const categoryMap = new Map<string, string>();

  for (const category of allCategories) {
    categoryMap.set(category.name, category.id);
  }

  // --------------------------------------------------
  // 3. Création des plats
  // --------------------------------------------------

  const menuItems = [
    {
      name: "Bourek maison",
      category: "Entrées",
      price: 85,
      description:
        "Feuilleté croustillant, viande épicée et herbes fraîches.",
      tags: ["Fait maison"],
      image:
        "https://images.unsplash.com/photo-1627662168223-7df99068099a?auto=format&fit=crop&w=900&q=85",
      chef: false,
    },

    {
      name: "Couscous Royal",
      category: "Traditionnels",
      price: 1850,
      description:
        "Semoule fine, légumes, pois chiches et sélection de viandes.",
      tags: ["Tradition"],
      image:
        "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=85",
      chef: true,
    },

    {
      name: "Tajine d'agneau",
      category: "Traditionnels",
      price: 1650,
      description:
        "Agneau fondant, pruneaux, amandes grillées et épices douces.",
      tags: ["Signature"],
      image:
        "https://images.unsplash.com/photo-1511690743698-d9d85f2fbf38?auto=format&fit=crop&w=900&q=85",
      chef: false,
    },

    {
      name: "Grillades mixtes",
      category: "Grillades",
      price: 2200,
      description:
        "Brochettes, côtelettes et poulet marinés puis grillés à la flamme.",
      tags: ["À partager"],
      image:
        "https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=900&q=85",
      chef: true,
    },

    {
      name: "Dorade du jour",
      category: "Poissons",
      price: 2100,
      description:
        "Poisson frais, citron confit, herbes et légumes rôtis.",
      tags: ["Arrivage"],
      image:
        "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=900&q=85",
      chef: false,
    },

    {
      name: "Mille-feuille aux dattes",
      category: "Desserts",
      price: 650,
      description:
        "Crème légère, dattes Deglet Nour et caramel au beurre salé.",
      tags: ["Douceur"],
      image:
        "https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=900&q=85",
      chef: false,
    },
  ];

  // --------------------------------------------------
  // 4. Insérer / mettre à jour les plats
  // --------------------------------------------------

  for (const item of menuItems) {
    const categoryId = categoryMap.get(item.category);

    if (!categoryId) {
      throw new Error(
        `Category not found: ${item.category}`
      );
    }

    const existingItem = await prisma.menuItem.findFirst({
      where: {
        name: item.name,
      },
    });

    if (existingItem) {
      await prisma.menuItem.update({
        where: {
          id: existingItem.id,
        },
        data: {
          description: item.description,
          price: item.price,
          image: item.image,
          tags: item.tags,
          chef: item.chef,
          available: true,
          categoryId,
        },
      });
    } else {
      await prisma.menuItem.create({
        data: {
          name: item.name,
          description: item.description,
          price: item.price,
          image: item.image,
          tags: item.tags,
          chef: item.chef,
          available: true,
          categoryId,
        },
      });
    }
  }

  console.log("✅ Menu items created");

  // --------------------------------------------------
  // 5. Résumé
  // --------------------------------------------------

  const categoriesCount = await prisma.category.count();
  const menuItemsCount = await prisma.menuItem.count();

  console.log("");
  console.log("================================");
  console.log("🎉 DATABASE SEED COMPLETED");
  console.log("================================");
  console.log(`Categories: ${categoriesCount}`);
  console.log(`Menu items: ${menuItemsCount}`);
  console.log("================================");
}

main()
  .catch((error) => {
    console.error("❌ Seed failed:");
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });