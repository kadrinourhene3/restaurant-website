import { NextResponse } from "next/server";

export const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, no-cache, max-age=0, must-revalidate",
  Pragma: "no-cache",
} as const;

export function errorResponse(
  error: string,
  status: number,
  details?: unknown
) {
  return NextResponse.json(
    details === undefined ? { error } : { error, details },
    { status, headers: NO_STORE_HEADERS }
  );
}

export async function readJson(request: Request) {
  try {
    return { ok: true as const, data: await request.json() as unknown };
  } catch {
    return {
      ok: false as const,
      response: errorResponse("Le corps de la requête doit être un JSON valide", 400),
    };
  }
}

export function errorCode(error: unknown) {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
  ) {
    return error.code;
  }

  return undefined;
}

export function logServerError(context: string, error: unknown) {
  const code = errorCode(error);
  const message = error instanceof Error ? error.message : String(error);
  console.error(context, { code, message });
}

export function databaseErrorResponse(context: string, error: unknown) {
  logServerError(context, error);
  const code = errorCode(error);
  const message = error instanceof Error ? error.message : "";
  const unavailable =
    code === "P1001" ||
    code === "P2024" ||
    /ETIMEDOUT|ECONNREFUSED|Failed to connect to upstream database/i.test(
      message
    );

  return errorResponse(
    unavailable
      ? "La base de données est temporairement indisponible"
      : "Une erreur interne est survenue",
    unavailable ? 503 : 500
  );
}
