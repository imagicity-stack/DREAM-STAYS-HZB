import { after } from "next/server";
import { DEFAULT_CONTENT } from "@/content/defaults";
import { appCheckEnforced } from "@/server/env";
import { AppError } from "@/server/errors";
import { appCheck, db } from "@/server/firebase";
import { sendEnquiryEmails } from "@/server/email";
import { publicRoute, readJson } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { createEnquiry, enquiryInput } from "@/server/reservations";
import { assertSameOrigin } from "@/server/session";

export const POST = publicRoute(async (req) => {
  assertSameOrigin(req);
  if (appCheckEnforced()) {
    const token = req.headers.get("x-firebase-appcheck");
    const ok = token && (await appCheck().verifyToken(token).then(() => true, () => false));
    if (!ok) throw new AppError(403, "app_check", "We could not verify this browser. Reload the page and try again.");
  }
  await rateLimit(req, "enquiry", 8, 3600);
  const input = enquiryInput.parse(await readJson(req, 20_000));
  if (input.website) throw new AppError(422, "invalid", "We could not accept this enquiry. Please contact the property directly.");
  const { enquiry, created } = await createEnquiry(input);
  // Email starts only after the save has succeeded, and cannot undo it.
  if (created)
    after(async () => {
      try {
        const copy = (await db().doc("websiteContent/booking").get()).data()?.confirmationNote ?? DEFAULT_CONTENT.booking!.confirmationNote;
        await sendEnquiryEmails(enquiry, String(copy));
      } catch (error) {
        console.error("[enquiry] email step failed", (error as { code?: unknown }).code ?? "");
      }
    });
  return { reference: enquiry.reference, estimate: enquiry.estimate ?? null, repeat: !created };
});
