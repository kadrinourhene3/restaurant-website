import "dotenv/config";

import { randomBytes } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma";

const appUrl = "http://127.0.0.1:3210";
const emailJsUrl = "http://127.0.0.1:3211/api/v1.0/email/send";
const suffix = randomBytes(8).toString("hex");
const adminEmail = `audit-admin-${suffix}@example.com`;
const adminPassword = `Audit-${randomBytes(16).toString("hex")}!`;
const customerEmail = `audit-customer-${suffix}@example.com`;
const cancelledCustomerEmail = `audit-cancelled-${suffix}@example.com`;
const missingConfigCustomerEmail = `audit-missing-config-${suffix}@example.com`;
const createdReservationIds: string[] = [];
let createdMenuItemId: string | undefined;
let emailRequests: Array<Record<string, unknown>> = [];

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function assertEmailCount(expected: number, message: string) {
  assert(emailRequests.length === expected, message);
}

async function json(response: Response) {
  return response.json().catch(() => null) as Promise<Record<string, any> | any[] | null>;
}

async function request(
  path: string,
  init: RequestInit = {},
  cookie?: string
) {
  return fetch(`${appUrl}${path}`, {
    ...init,
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...init.headers,
    },
  });
}

async function waitUntilReady(child: ChildProcess) {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (child.exitCode !== null) {
      throw new Error(`Next.js stopped before becoming ready (${child.exitCode})`);
    }

    try {
      const response = await request("/api/menu");
      if (response.status < 500) return;
    } catch {
      // The server is still starting.
    }

    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  throw new Error("Next.js did not become ready in time");
}

async function startNext(emailConfigured = true) {
  const nextBin = require.resolve("next/dist/bin/next");
  const child = spawn(
    process.execPath,
    [nextBin, "start", "--hostname", "127.0.0.1", "--port", "3210"],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        DATABASE_POOL_MAX: "1",
        EMAILJS_API_URL: emailJsUrl,
        EMAILJS_SERVICE_ID: "test-service",
        EMAILJS_TEMPLATE_ID: "test-template",
        EMAILJS_PUBLIC_KEY: "test-public-key",
        EMAILJS_PRIVATE_KEY: emailConfigured ? "test-private-key" : "",
      },
      stdio: ["ignore", "pipe", "pipe"],
    }
  );

  child.stdout?.on("data", (chunk) => process.stdout.write(chunk));
  child.stderr?.on("data", (chunk) => process.stderr.write(chunk));
  await waitUntilReady(child);
  return child;
}

async function stopNext(child: ChildProcess | undefined) {
  if (!child || child.exitCode !== null) return;
  child.kill();
  await Promise.race([
    once(child, "exit"),
    new Promise((resolve) => setTimeout(resolve, 5_000)),
  ]);
}

async function run() {
  const emailServer = createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      try {
        emailRequests.push(JSON.parse(body));
        res.writeHead(200, { "Content-Type": "text/plain" });
        res.end("OK");
      } catch {
        res.writeHead(400);
        res.end("Invalid JSON");
      }
    });
  });

  emailServer.listen(3211, "127.0.0.1");
  await once(emailServer, "listening");

  let next: ChildProcess | undefined;

  try {
    await prisma.admin.create({
      data: {
        email: adminEmail,
        passwordHash: await bcrypt.hash(adminPassword, 4),
      },
    });

    next = await startNext();

    assert((await request("/api/menu")).status === 200, "GET /api/menu failed");
    const categoriesResponse = await request("/api/categories");
    assert(categoriesResponse.status === 200, "GET /api/categories failed");
    const categories = await json(categoriesResponse);
    assert(Array.isArray(categories) && categories.length > 0, "No category available");

    assert((await request("/api/admin/menu")).status === 401, "Admin menu is public");
    assert((await request("/api/reservations")).status === 401, "Reservations are public");
    assert(
      (
        await request("/api/reservations/not-found", {
          method: "PATCH",
          body: JSON.stringify({ status: "CONFIRMED" }),
        })
      ).status === 401,
      "Unauthorized status update was accepted"
    );
    assert(
      (await request("/api/reservations", { method: "POST", body: "{" })).status === 400,
      "Invalid JSON did not return 400"
    );

    const login = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: adminEmail.toUpperCase(), password: adminPassword }),
    });
    assert(login.status === 200, "Admin login failed");
    const setCookie = login.headers.get("set-cookie");
    assert(setCookie, "Login cookie missing");
    const cookie = setCookie.split(";", 1)[0];
    assert((await request("/api/auth/me", {}, cookie)).status === 200, "Session check failed");
    assert(
      (await request("/admin/reservations", {}, cookie)).status === 200,
      "Admin reservations page failed"
    );
    assert(
      (
        await request(
          "/api/reservations/!",
          { method: "PATCH", body: JSON.stringify({ status: "CONFIRMED" }) },
          cookie
        )
      ).status === 400,
      "Invalid reservation ID did not return 400"
    );
    assert(
      (
        await request(
          "/api/reservations/not-found",
          { method: "PATCH", body: JSON.stringify({ status: "CONFIRMED" }) },
          cookie
        )
      ).status === 404,
      "Missing reservation did not return 404"
    );

    const menuCreate = await request(
      "/api/menu",
      {
        method: "POST",
        body: JSON.stringify({
          name: `Audit dish ${suffix}`,
          description: "Temporary integration test dish",
          price: 1234,
          image: "https://example.com/audit-dish.jpg",
          tags: ["audit"],
          categoryId: (categories as any[])[0].id,
          chef: false,
          available: true,
        }),
      },
      cookie
    );
    assert(menuCreate.status === 201, "Menu creation failed");
    const menuCreated = await json(menuCreate) as Record<string, any>;
    createdMenuItemId = menuCreated.menuItem.id;

    const menuUpdate = await request(
      `/api/menu/${createdMenuItemId}`,
      { method: "PATCH", body: JSON.stringify({ price: 1235 }) },
      cookie
    );
    assert(menuUpdate.status === 200, "Partial menu update failed");

    const reservationPayload = {
      fullName: "Audit Customer",
      phone: "+213 555 00 00 01",
      email: customerEmail,
      guests: 2,
      date: "2099-12-30",
      time: "19:30",
      specialRequest: "Integration test",
    };
    const duplicateResults = await Promise.all([
      request("/api/reservations", {
        method: "POST",
        body: JSON.stringify(reservationPayload),
      }),
      request("/api/reservations", {
        method: "POST",
        body: JSON.stringify(reservationPayload),
      }),
    ]);
    const duplicateStatuses = duplicateResults.map((response) => response.status).sort();
    assert(
      duplicateStatuses[0] === 201 && duplicateStatuses[1] === 409,
      `Duplicate reservation statuses: ${duplicateStatuses.join(",")}`
    );
    const createdResponse = duplicateResults.find((response) => response.status === 201)!;
    const created = await json(createdResponse) as Record<string, any>;
    createdReservationIds.push(created.reservation.id);

    const concurrentDecision = await Promise.all([
      request(
        `/api/reservations/${created.reservation.id}`,
        { method: "PATCH", body: JSON.stringify({ status: "CONFIRMED" }) },
        cookie
      ),
      request(
        `/api/reservations/${created.reservation.id}`,
        { method: "PATCH", body: JSON.stringify({ status: "CONFIRMED" }) },
        cookie
      ),
    ]);
    assert(
      concurrentDecision.some((response) => response.status === 200),
      "Concurrent confirmation failed"
    );
    assertEmailCount(1, "Confirmation email was sent more than once");
    const firstParams = emailRequests[0].template_params as Record<string, unknown>;
    assert(firstParams.to_email === customerEmail, "Confirmation recipient is incorrect");
    assert(
      JSON.stringify(Object.keys(firstParams).sort()) ===
        JSON.stringify([
          "additional_message",
          "customer_name",
          "email_subject",
          "guests",
          "reservation_date",
          "reservation_time",
          "status",
          "status_message",
          "to_email",
        ]),
      "Confirmation template parameter names are incorrect"
    );
    assert(firstParams.customer_name === reservationPayload.fullName, "Customer name is incorrect");
    assert(
      firstParams.status_message ===
        "Nous avons le plaisir de vous informer que votre réservation a été confirmée.",
      "Confirmation status message is incorrect"
    );
    assert(firstParams.reservation_time === reservationPayload.time, "Reservation time is incorrect");
    assert(firstParams.guests === String(reservationPayload.guests), "Guest count is incorrect");
    assert(firstParams.status === "Confirmée", "Confirmation label is incorrect");
    assert(
      firstParams.email_subject === "Réservation confirmée — Dar Saveurs",
      "Confirmation subject is incorrect"
    );
    assert(
      firstParams.additional_message ===
        "Votre table vous attend. Nous vous remercions pour votre confiance et avons hâte de vous accueillir.",
      "Confirmation additional message is incorrect"
    );
    assert(
      typeof firstParams.reservation_date === "string" && firstParams.reservation_date.length > 0,
      "Formatted reservation date is missing"
    );
    assert(
      emailRequests[0].accessToken === "test-private-key",
      "Private key accessToken is missing from the server request"
    );

    const repeated = await request(
      `/api/reservations/${created.reservation.id}`,
      { method: "PATCH", body: JSON.stringify({ status: "CONFIRMED" }) },
      cookie
    );
    assert(repeated.status === 200, "Repeated status was not idempotent");
    assertEmailCount(1, "Repeated status sent another email");

    const cancelledCreate = await request("/api/reservations", {
      method: "POST",
      body: JSON.stringify({
        ...reservationPayload,
        email: cancelledCustomerEmail,
        time: "20:30",
      }),
    });
    assert(cancelledCreate.status === 201, "Cancellation test reservation failed");
    const cancelled = await json(cancelledCreate) as Record<string, any>;
    createdReservationIds.push(cancelled.reservation.id);
    const cancellation = await request(
      `/api/reservations/${cancelled.reservation.id}`,
      { method: "PATCH", body: JSON.stringify({ status: "CANCELLED" }) },
      cookie
    );
    assert(cancellation.status === 200, "Cancellation failed");
    assertEmailCount(2, "Cancellation email count is incorrect");
    const secondParams = emailRequests[1].template_params as Record<string, unknown>;
    assert(secondParams.to_email === cancelledCustomerEmail, "Cancellation recipient is incorrect");
    assert(secondParams.customer_name === reservationPayload.fullName, "Cancellation customer name is incorrect");
    assert(
      secondParams.status_message ===
        "Nous sommes désolés de vous informer que votre réservation n'a pas pu être confirmée.",
      "Cancellation status message is incorrect"
    );
    assert(secondParams.reservation_time === "20:30", "Cancellation time is incorrect");
    assert(secondParams.guests === String(reservationPayload.guests), "Cancellation guest count is incorrect");
    assert(secondParams.status === "Annulée", "Cancellation label is incorrect");
    assert(
      secondParams.email_subject === "Mise à jour de votre réservation — Dar Saveurs",
      "Cancellation subject is incorrect"
    );
    assert(
      secondParams.additional_message ===
        "Nous vous invitons à effectuer une nouvelle réservation pour une autre date ou un autre horaire.",
      "Cancellation additional message is incorrect"
    );

    const repeatedCancellation = await request(
      `/api/reservations/${cancelled.reservation.id}`,
      { method: "PATCH", body: JSON.stringify({ status: "CANCELLED" }) },
      cookie
    );
    assert(repeatedCancellation.status === 200, "Repeated cancellation was not idempotent");
    assertEmailCount(2, "Repeated cancellation sent another email");

    const missingConfigCreate = await request("/api/reservations", {
      method: "POST",
      body: JSON.stringify({
        ...reservationPayload,
        email: missingConfigCustomerEmail,
        time: "21:30",
      }),
    });
    assert(missingConfigCreate.status === 201, "Missing-config test reservation failed");
    const missingConfigReservation = await json(missingConfigCreate) as Record<string, any>;
    createdReservationIds.push(missingConfigReservation.reservation.id);

    const menuDelete = await request(
      `/api/menu/${createdMenuItemId}`,
      { method: "DELETE" },
      cookie
    );
    assert(menuDelete.status === 200, "Menu deletion failed");
    createdMenuItemId = undefined;

    await stopNext(next);
    next = await startNext(false);

    const missingConfiguration = await request(
      `/api/reservations/${missingConfigReservation.reservation.id}`,
      { method: "PATCH", body: JSON.stringify({ status: "CONFIRMED" }) },
      cookie
    );
    assert(missingConfiguration.status === 503, "Missing EmailJS config was not controlled");
    const missingConfigurationBody = await json(missingConfiguration) as Record<string, any>;
    assert(
      typeof missingConfigurationBody.error === "string" &&
        missingConfigurationBody.error.includes("EMAILJS_PRIVATE_KEY"),
      "Missing private key was not identified safely"
    );
    const reservationsAfterFailure = await request("/api/reservations", {}, cookie);
    const failedStatusData = await json(reservationsAfterFailure) as any[];
    assert(
      failedStatusData.find(
        (reservation) => reservation.id === missingConfigReservation.reservation.id
      )?.status === "PENDING",
      "Status was committed despite missing EmailJS configuration"
    );
    assertEmailCount(2, "Missing configuration triggered an EmailJS request");

    await stopNext(next);
    next = await startNext();

    const concurrentReads = await Promise.all([
      ...Array.from({ length: 10 }, () => request("/api/menu")),
      ...Array.from({ length: 10 }, () => request("/api/categories")),
      ...Array.from({ length: 10 }, () => request("/api/reservations", {}, cookie)),
    ]);
    assert(
      concurrentReads.every((response) => response.status === 200),
      `Concurrent reads failed: ${concurrentReads.map((response) => response.status).join(",")}`
    );

    assert(
      (await request("/api/auth/logout", { method: "POST" }, cookie)).status === 200,
      "Logout failed"
    );

    console.log("Integration tests passed");
  } finally {
    await stopNext(next);
    emailServer.close();
    await once(emailServer, "close");

    if (createdMenuItemId) {
      await prisma.menuItem.deleteMany({ where: { id: createdMenuItemId } });
    }
    if (createdReservationIds.length > 0) {
      await prisma.reservation.deleteMany({ where: { id: { in: createdReservationIds } } });
    }
    await prisma.admin.deleteMany({ where: { email: adminEmail } });
    await prisma.$disconnect();
  }
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
