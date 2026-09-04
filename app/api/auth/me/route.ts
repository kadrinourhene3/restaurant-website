import { NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import {
  databaseErrorResponse,
  errorResponse,
  NO_STORE_HEADERS,
} from "@/lib/api";

export async function GET() {
  let admin;
  try {
    admin = await getCurrentAdmin();
  } catch (error) {
    return databaseErrorResponse("GET /api/auth/me", error);
  }

  if (!admin) {
    return errorResponse("Non authentifié", 401, { authenticated: false });
  }

  return NextResponse.json(
    { authenticated: true, admin },
    { headers: NO_STORE_HEADERS }
  );
}
