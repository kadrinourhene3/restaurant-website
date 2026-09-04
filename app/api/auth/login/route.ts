import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "@/lib/prisma";
import {
  ADMIN_COOKIE_NAME,
  ADMIN_JWT_AUDIENCE,
  ADMIN_JWT_ISSUER,
  getJwtSecret,
} from "@/lib/auth";
import {
  databaseErrorResponse,
  errorResponse,
  NO_STORE_HEADERS,
  readJson,
} from "@/lib/api";

const loginSchema = z
  .object({
    email: z.string().trim().email().max(150).transform((email) => email.toLowerCase()),
    password: z.string().min(1).max(200),
  })
  .strict();

export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body.ok) return body.response;

  const result = loginSchema.safeParse(body.data);
  if (!result.success) return errorResponse("Identifiants invalides", 400);

  try {
    const admin = await prisma.admin.findUnique({
      where: { email: result.data.email },
      select: { id: true, email: true, passwordHash: true },
    });

    if (!admin || !(await bcrypt.compare(result.data.password, admin.passwordHash))) {
      return errorResponse("Email ou mot de passe incorrect", 401);
    }

    const token = jwt.sign({ email: admin.email }, getJwtSecret(), {
      algorithm: "HS256",
      subject: admin.id,
      issuer: ADMIN_JWT_ISSUER,
      audience: ADMIN_JWT_AUDIENCE,
      expiresIn: "7d",
    });

    const response = NextResponse.json(
      { message: "Connexion réussie", admin: { id: admin.id, email: admin.email } },
      { headers: NO_STORE_HEADERS }
    );

    response.cookies.set({
      name: ADMIN_COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    return databaseErrorResponse("POST /api/auth/login", error);
  }
}
