import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import {
  EmailJsConfigurationError,
  EmailJsRequestError,
  sendReservationStatusEmail,
} from "@/lib/email";
import {
  databaseErrorResponse,
  errorCode,
  errorResponse,
  logServerError,
  NO_STORE_HEADERS,
  readJson,
} from "@/lib/api";
import {
  reservationStatusSchema,
  reservationActiveKey,
  resourceIdSchema,
} from "@/lib/validation";

type ReservationRouteContext = {
  params: Promise<{ id: string }>;
};

const allowedTransitions = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["COMPLETED", "CANCELLED"],
  CANCELLED: ["PENDING"],
  COMPLETED: [],
} as const;

export async function PATCH(
  request: Request,
  context: ReservationRouteContext
) {
  let admin;
  try {
    admin = await getCurrentAdmin();
  } catch (error) {
    return databaseErrorResponse(
      "PATCH /api/reservations/[id] authentication",
      error
    );
  }
  if (!admin) return errorResponse("Non authentifié", 401);

  const idResult = resourceIdSchema.safeParse((await context.params).id);
  if (!idResult.success) {
    return errorResponse("Identifiant de réservation invalide", 400);
  }

  const body = await readJson(request);
  if (!body.ok) return body.response;

  const result = reservationStatusSchema.safeParse(body.data);
  if (!result.success) return errorResponse("Statut invalide", 400);

  const id = idResult.data;
  const newStatus = result.data.status;

  try {
    const existing = await prisma.reservation.findUnique({ where: { id } });
    if (!existing) return errorResponse("Réservation introuvable", 404);

    const statusChanged = existing.status !== newStatus;
    if (
      statusChanged &&
      !(allowedTransitions[existing.status] as readonly string[]).includes(
        newStatus
      )
    ) {
      return errorResponse(
        `Transition de ${existing.status} vers ${newStatus} impossible`,
        409
      );
    }

    const isDecision =
      newStatus === "CONFIRMED" || newStatus === "CANCELLED";
    const shouldSendEmail =
      isDecision && existing.notificationStatus !== newStatus;

    if (!statusChanged && !shouldSendEmail) {
      if (isDecision && existing.notificationSentAt === null) {
        return errorResponse(
          "La notification de cette décision est déjà en cours de traitement",
          409
        );
      }

      return NextResponse.json(
        {
          message: "Le statut est déjà à jour",
          reservation: existing,
          emailSent: existing.notificationSentAt !== null,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    // Compare-and-set on status + updatedAt makes the update safe when two
    // administrators submit a decision at nearly the same time.
    const claim = await prisma.reservation.updateMany({
      where: {
        id,
        status: existing.status,
        updatedAt: existing.updatedAt,
      },
      data: shouldSendEmail
        ? {
            status: newStatus,
            notificationStatus: newStatus,
            notificationSentAt: null,
          }
        : {
            status: newStatus,
            activeKey:
              newStatus === "CANCELLED" || newStatus === "COMPLETED"
                ? null
                : newStatus === "PENDING"
                  ? reservationActiveKey(
                      existing.email,
                      existing.date.toISOString().slice(0, 10),
                      existing.time
                    )
                  : existing.activeKey,
          },
    });

    if (claim.count !== 1) {
      return errorResponse(
        "La réservation vient d'être modifiée. Rechargez les données avant de réessayer",
        409
      );
    }

    let reservation = await prisma.reservation.findUniqueOrThrow({
      where: { id },
    });

    if (shouldSendEmail) {
      try {
        await sendReservationStatusEmail(
          {
            fullName: reservation.fullName,
            email: reservation.email,
            guests: reservation.guests,
            date: reservation.date,
            time: reservation.time,
          },
          newStatus
        );
      } catch (emailError) {
        logServerError(
          `EmailJS reservation notification reservationId=${id} targetStatus=${newStatus}`,
          emailError
        );

        const rollback = await prisma.reservation.updateMany({
          where: {
            id,
            status: newStatus,
            notificationStatus: newStatus,
            notificationSentAt: null,
            updatedAt: reservation.updatedAt,
          },
          data: {
            status: existing.status,
            notificationStatus: existing.notificationStatus,
            notificationSentAt: existing.notificationSentAt,
          },
        });

        if (rollback.count !== 1) {
          return errorResponse(
            "L'email a échoué et l'état de la réservation doit être vérifié",
            500
          );
        }

        if (emailError instanceof EmailJsConfigurationError) {
          return errorResponse(
            `Configuration EmailJS incomplète (${emailError.missingVariables.join(", ")}) ; le statut n'a pas été modifié`,
            503
          );
        }

        if (emailError instanceof EmailJsRequestError) {
          return errorResponse(
            `EmailJS a refusé la notification (HTTP ${emailError.status}) ; le statut n'a pas été modifié`,
            502
          );
        }

        return errorResponse(
          "EmailJS n'a pas pu envoyer la notification ; le statut n'a pas été modifié",
          502
        );
      }

      reservation = await prisma.reservation.update({
        where: { id },
        data: {
          notificationSentAt: new Date(),
          activeKey: newStatus === "CANCELLED" ? null : reservation.activeKey,
        },
      });
    }

    return NextResponse.json(
      {
        message: shouldSendEmail
          ? "Statut mis à jour et email envoyé au client"
          : "Statut de la réservation mis à jour",
        reservation,
        emailSent: shouldSendEmail,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    if (errorCode(error) === "P2002") {
      return errorResponse(
        "Une autre réservation active existe déjà pour cet email, cette date et cette heure",
        409
      );
    }
    return databaseErrorResponse("PATCH /api/reservations/[id]", error);
  }
}
