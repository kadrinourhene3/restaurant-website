import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { databaseErrorResponse, NO_STORE_HEADERS } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const categories = await prisma.category.findMany({
      orderBy: {
        name: "asc",
      },
    });

    return NextResponse.json(categories, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return databaseErrorResponse("GET /api/categories", error);
  }
}
