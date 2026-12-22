import { z } from "zod";

// Zod probes for eval to speed itself up, which the site's security policy blocks.
z.config({ jitless: true });
import { normalisePhone } from "./format";

/** The same contact checks run in the browser and on the server. */
export const phoneInput = z.string().trim().max(20, "That number is too long")
  .refine((v) => /^\+?[\d\s()-]+$/.test(v) && /^\d{11,15}$/.test(normalisePhone(v)), "Enter a full phone number, with a country code if it is outside India");
export const emailInput = z.string().trim().max(200).pipe(z.email("Enter an email address such as name@example.com"));
export const nameInput = z.string().trim().min(2, "Enter your full name").max(100);
export const contactSchema = z.object({
  name: nameInput,
  phone: phoneInput,
  email: emailInput,
  message: z.string().trim().max(2000, "Keep this under 2000 characters"),
  website: z.string(),
});
export const messageSchema = contactSchema.extend({ message: z.string().trim().min(5, "Write a short message").max(2000) });
