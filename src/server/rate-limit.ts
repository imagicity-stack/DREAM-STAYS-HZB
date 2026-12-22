import "server-only";
import { createHash } from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { AppError } from "./errors";
import { db } from "./firebase";

export const clientIp = (req: Request) =>
  req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

/** Fixed window counter in Firestore, so the limit holds across serverless instances. IPs are hashed. */
export async function rateLimit(req: Request, name: string, max: number, windowSeconds: number) {
  const window = Math.floor(Date.now() / 1000 / windowSeconds);
  const key = createHash("sha256").update(`${name}|${clientIp(req)}|${window}`).digest("hex").slice(0, 40);
  const ref = db().doc(`rateLimits/${key}`);
  const allowed = await db().runTransaction(async (tx) => {
    const count = ((await tx.get(ref)).data()?.count as number | undefined) ?? 0;
    if (count >= max) return false;
    tx.set(ref, { count: count + 1, expiresAt: Timestamp.fromMillis((window + 2) * windowSeconds * 1000) });
    return true;
  });
  if (!allowed) throw new AppError(429, "rate_limited", "Too many attempts. Please wait a few minutes and try again.");
}
