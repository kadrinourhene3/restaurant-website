import "server-only";

type ReservationEmailData = {
  fullName: string;
  email: string;
  guests: number;
  date: Date;
  time: string;
};

const requiredEmailJsVariables = [
  "EMAILJS_SERVICE_ID",
  "EMAILJS_TEMPLATE_ID",
  "EMAILJS_PUBLIC_KEY",
  "EMAILJS_PRIVATE_KEY",
] as const;

export class EmailJsConfigurationError extends Error {
  constructor(public readonly missingVariables: readonly string[]) {
    super(`Missing EmailJS configuration: ${missingVariables.join(", ")}`);
    this.name = "EmailJsConfigurationError";
  }
}

export class EmailJsRequestError extends Error {
  constructor(
    public readonly status: number,
    public readonly providerMessage?: string
  ) {
    super(
      `EmailJS request failed with status ${status}${providerMessage ? `: ${providerMessage}` : ""}`
    );
    this.name = "EmailJsRequestError";
  }
}

const globalForEmailJs = globalThis as unknown as {
  emailJsQueue?: Promise<unknown>;
  emailJsLastRequestAt?: number;
};

function emailJsConfiguration() {
  const missingVariables = requiredEmailJsVariables.filter(
    (name) => !process.env[name]?.trim()
  );

  if (missingVariables.length > 0) {
    throw new EmailJsConfigurationError(missingVariables);
  }

  return {
    serviceId: process.env.EMAILJS_SERVICE_ID!.trim(),
    templateId: process.env.EMAILJS_TEMPLATE_ID!.trim(),
    publicKey: process.env.EMAILJS_PUBLIC_KEY!.trim(),
    privateKey: process.env.EMAILJS_PRIVATE_KEY!.trim(),
  };
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(date);
}

function safeProviderMessage(
  message: string,
  configuration: ReturnType<typeof emailJsConfiguration>
) {
  const secrets = [
    configuration.serviceId,
    configuration.templateId,
    configuration.publicKey,
    configuration.privateKey,
  ].filter((value): value is string => Boolean(value));

  let sanitized = message.replace(/\s+/g, " ").trim();
  for (const secret of secrets) {
    sanitized = sanitized.replaceAll(secret, "[redacted]");
  }

  sanitized = sanitized.replace(
    /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
    "[redacted-email]"
  );
  return sanitized.slice(0, 300) || undefined;
}

async function sendWithEmailJs(
  reservation: ReservationEmailData,
  status: "CONFIRMED" | "CANCELLED"
) {
  const configuration = emailJsConfiguration();
  const isConfirmed = status === "CONFIRMED";

  const response = await fetch(
    process.env.EMAILJS_API_URL?.trim() ||
      "https://api.emailjs.com/api/v1.0/email/send",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        service_id: configuration.serviceId,
        template_id: configuration.templateId,
        user_id: configuration.publicKey,
        accessToken: configuration.privateKey,
        template_params: {
          // Configure the EmailJS template recipient as {{to_email}}.
          to_email: reservation.email,
          email_subject: isConfirmed
            ? "Réservation confirmée — Dar Saveurs"
            : "Mise à jour de votre réservation — Dar Saveurs",
          customer_name: reservation.fullName,
          status_message: isConfirmed
            ? "Nous avons le plaisir de vous informer que votre réservation a été confirmée."
            : "Nous sommes désolés de vous informer que votre réservation n'a pas pu être confirmée.",
          reservation_date: formatDate(reservation.date),
          reservation_time: reservation.time,
          guests: String(reservation.guests),
          status: isConfirmed ? "Confirmée" : "Annulée",
          additional_message: isConfirmed
            ? "Votre table vous attend. Nous vous remercions pour votre confiance et avons hâte de vous accueillir."
            : "Nous vous invitons à effectuer une nouvelle réservation pour une autre date ou un autre horaire.",
        },
      }),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    }
  );

  const responseText = await response.text();

  if (!response.ok) {
    throw new EmailJsRequestError(
      response.status,
      safeProviderMessage(responseText, configuration)
    );
  }

  return {
    status: response.status,
    text: responseText,
  };
}

export async function sendReservationStatusEmail(
  reservation: ReservationEmailData,
  status: "CONFIRMED" | "CANCELLED"
) {
  // EmailJS documents a one-request-per-second limit. Serialize requests in
  // this process; the database claim in the API route prevents duplicates.
  const queuedRequest = (globalForEmailJs.emailJsQueue ?? Promise.resolve())
    .catch(() => undefined)
    .then(async () => {
      const elapsed =
        Date.now() - (globalForEmailJs.emailJsLastRequestAt ?? 0);
      const delay = Math.max(0, 1_000 - elapsed);

      if (delay > 0) {
        await new Promise((resolve) => setTimeout(resolve, delay));
      }

      try {
        return await sendWithEmailJs(reservation, status);
      } finally {
        globalForEmailJs.emailJsLastRequestAt = Date.now();
      }
    });

  globalForEmailJs.emailJsQueue = queuedRequest;
  return queuedRequest;
}
