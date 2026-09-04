import "server-only";

import { createHash } from "node:crypto";
import { z } from "zod";

export const resourceIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/);

const httpUrlSchema = z
  .string()
  .trim()
  .url("L'URL de l'image est invalide")
  .refine((value) => {
    const protocol = new URL(value).protocol;
    return protocol === "http:" || protocol === "https:";
  }, "L'image doit utiliser une URL HTTP ou HTTPS");

const integerFromForm = z.preprocess(
  (value) =>
    typeof value === "string" && /^\d+$/.test(value.trim())
      ? Number(value)
      : value,
  z.number().int()
);

const menuFields = {
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().min(5).max(1000),
  price: integerFromForm.pipe(z.number().min(0).max(10_000_000)),
  image: httpUrlSchema,
  tags: z
    .array(z.string().trim().min(1).max(40))
    .max(20)
    .transform((tags) => [...new Set(tags)]),
  categoryId: resourceIdSchema,
  chef: z.boolean(),
  available: z.boolean(),
};

export const createMenuItemSchema = z
  .object({
    ...menuFields,
    tags: menuFields.tags.default([]),
    chef: menuFields.chef.default(false),
    available: menuFields.available.default(true),
  })
  .strict();

export const updateMenuItemSchema = z
  .object(menuFields)
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Au moins un champ doit être fourni",
  });

function isCalendarDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

const phoneSchema = z
  .string()
  .trim()
  .min(8)
  .max(30)
  .regex(/^[0-9+().\s-]+$/, "Numéro de téléphone invalide")
  .refine(
    (phone) => phone.replace(/\D/g, "").length >= 8,
    "Numéro de téléphone invalide"
  );

export const reservationSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100),
    phone: phoneSchema,
    email: z.string().trim().email().max(150).transform((email) => email.toLowerCase()),
    guests: integerFromForm.pipe(z.number().min(1).max(30)),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide")
      .refine(isCalendarDate, "Date invalide"),
    time: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Heure invalide"),
    specialRequest: z.string().trim().max(1000).optional().or(z.literal("")),
  })
  .strict();

export const reservationStatusSchema = z
  .object({
    status: z.enum(["PENDING", "CONFIRMED", "CANCELLED", "COMPLETED"]),
  })
  .strict();

export function restaurantToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Algiers",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function reservationActiveKey(email: string, date: string, time: string) {
  return createHash("sha256")
    .update(`${email}|${date}|${time}`)
    .digest("hex");
}
