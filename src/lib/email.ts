import { z } from "zod";

/** Trimmed, lower-cased email, matching the database's `email_address` domain. */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email());
