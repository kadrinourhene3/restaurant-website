import { NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME } from "@/lib/auth";
import { NO_STORE_HEADERS } from "@/lib/api";

export async function POST() {
  const response = NextResponse.json(
    {
      message: "Déconnexion réussie",
    },
    {
      status: 200,
      headers: NO_STORE_HEADERS,
    }
  );

  response.cookies.set({
    name: ADMIN_COOKIE_NAME,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    expires: new Date(0),
    path: "/",
  });

  return response;
}
