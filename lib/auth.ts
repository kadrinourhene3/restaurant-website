import "server-only";

import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import { prisma } from "@/lib/prisma";
import { logServerError } from "@/lib/api";

export const ADMIN_COOKIE_NAME = "admin_token";
export const ADMIN_JWT_ISSUER = "dar-saveurs";
export const ADMIN_JWT_AUDIENCE = "dar-saveurs-admin";

type AdminToken = {
  adminId: string;
  email: string;
};

export function getJwtSecret() {
  const secret = process.env.JWT_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET must contain at least 32 characters");
  }

  return secret;
}

export async function getCurrentAdmin(): Promise<AdminToken | null> {
  const token = (await cookies()).get(ADMIN_COOKIE_NAME)?.value;
  if (!token) return null;

  let decoded: string | jwt.JwtPayload;

  try {
    decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ["HS256"],
      issuer: ADMIN_JWT_ISSUER,
      audience: ADMIN_JWT_AUDIENCE,
    });
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) return null;
    logServerError("getCurrentAdmin", error);
    throw error;
  }

  if (
    typeof decoded !== "object" ||
    decoded === null ||
    typeof decoded.sub !== "string" ||
    typeof decoded.email !== "string"
  ) {
    return null;
  }

  // A signed token must not outlive a deleted or renamed administrator.
  const admin = await prisma.admin.findFirst({
    where: { id: decoded.sub, email: decoded.email },
    select: { id: true, email: true },
  });

  return admin ? { adminId: admin.id, email: admin.email } : null;
}
