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
import {
  reservationActiveKey,
  reservationSchema,
  restaurantToday,
} from "@/lib/validation";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const reservationAdminSelect = {
  id: true,
  fullName: true,
  phone: true,
  email: true,
  guests: true,
  date: true,
  time: true,
  specialRequest: true,
  status: true,
  notificationStatus: true,
  notificationSentAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body.ok) return body.response;

  const result = reservationSchema.safeParse(body.data);
  if (!result.success) {
    return errorResponse(
      "Données de réservation invalides",
      400,
      result.error.flatten()
    );
  }

  const data = result.data;
  if (data.date < restaurantToday()) {
    return errorResponse("La date ne peut pas être dans le passé", 400);
  }

  const activeKey = reservationActiveKey(data.email, data.date, data.time);

  try {
    // This legacy check covers active rows created before activeKey existed.
    const existingReservation = await prisma.reservation.findFirst({
      where: {
        email: data.email,
        date: new Date(`${data.date}T00:00:00.000Z`),
        time: data.time,
        status: { in: ["PENDING", "CONFIRMED"] },
      },
      select: { id: true },
    });

    if (existingReservation) {
      return errorResponse(
        "Une réservation active existe déjà pour cet email, cette date et cette heure",
        409
      );
    }

    const reservation = await prisma.reservation.create({
      data: {
        fullName: data.fullName,
        phone: data.phone,
        email: data.email,
        guests: data.guests,
        date: new Date(`${data.date}T00:00:00.000Z`),
        time: data.time,
        specialRequest: data.specialRequest || null,
        activeKey,
      },
      select: {
        id: true,
        status: true,
        date: true,
        time: true,
      },
    });

    return NextResponse.json(
      {
        message: "Votre demande de réservation a bien été envoyée",
        reservation,
      },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    if (errorCode(error) === "P2002") {
      return errorResponse(
        "Une réservation active existe déjà pour cet email, cette date et cette heure",
        409
      );
    }

    return databaseErrorResponse("POST /api/reservations", error);
  }
}

export async function GET() {
  let admin;
  try {
    admin = await getCurrentAdmin();
  } catch (error) {
    return databaseErrorResponse("GET /api/reservations authentication", error);
  }
  if (!admin) return errorResponse("Non authentifié", 401);

  try {
    const reservations = await prisma.reservation.findMany({
      select: reservationAdminSelect,
      orderBy: [{ date: "asc" }, { time: "asc" }],
    });

    return NextResponse.json(reservations, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return databaseErrorResponse("GET /api/reservations", error);
  }
}
