import "server-only";
import { NextResponse } from "next/server";
import { z, ZodError } from "zod";
import type { Capability, Level } from "@/lib/permissions";
import type { StaffSession } from "@/lib/types";
import { AppError, unavailable } from "./errors";
import { withDeadline } from "./firebase";
import { assertCan, assertCsrf, getStaff } from "./session";

export function fieldErrors(error: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[issue.path.join(".")] ??= issue.message;
  return out;
}

const OUTAGE_CODES = new Set<unknown>([4, 13, 14, "ECONNREFUSED", "ENOTFOUND", "ETIMEDOUT", "ECONNRESET", "app/network-error", "auth/network-request-failed"]);

export function errorResponse(error: unknown): NextResponse {
  let e = error;
  if (e instanceof ZodError)
    e = new AppError(422, "invalid", "Some details need another look.", { fields: fieldErrors(e) });
  if (!(e instanceof AppError)) {
    const code = (e as { code?: unknown })?.code;
    // Log the type of failure only. Request bodies can hold guest details.
    console.error("[api]", code ?? "", e instanceof Error ? e.message.slice(0, 300) : "unknown error");
    e = OUTAGE_CODES.has(code) ? unavailable() : new AppError(500, "server_error", "Something went wrong. Nothing was confirmed. Please try again.");
  }
  const app = e as AppError;
  return NextResponse.json(
    { error: { code: app.code, message: app.message, details: app.details } },
    { status: app.status, headers: { "Cache-Control": "no-store" } },
  );
}

export async function readJson(req: Request, limit = 400_000): Promise<unknown> {
  const text = await req.text();
  if (text.length > limit) throw new AppError(413, "too_large", "That request is too large.");
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw new AppError(400, "bad_json", "The request could not be read.");
  }
}

export function publicRoute<P = unknown>(handler: (req: Request, params: P) => Promise<unknown>) {
  return async (req: Request, ctx: { params: Promise<P> }) => {
    try {
      const result = await withDeadline(handler(req, await ctx.params), 12_000, req.method === "GET");
      return result instanceof Response ? result : NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      return errorResponse(error);
    }
  };
}

interface AdminContext<P> {
  req: Request;
  staff: StaffSession;
  params: P;
  query: URLSearchParams;
  body: <T extends z.ZodType>(schema: T) => Promise<z.output<T>>;
}

/** Session, permission, CSRF and error handling for every protected operation. */
export function adminRoute<P = Record<string, string>>(
  capability: Capability | null,
  level: Exclude<Level, "none">,
  handler: (ctx: AdminContext<P>) => Promise<unknown>,
  deadline?: number,
) {
  return async (req: Request, ctx: { params: Promise<P> }) => {
    try {
      const staff = await getStaff();
      if (!staff) throw new AppError(401, "signed_out", "Please sign in again.");
      if (capability) assertCan(staff, capability, level);
      if (req.method !== "GET" && req.method !== "HEAD") await assertCsrf(req);
      const result = await withDeadline(
        handler({
          req,
          staff,
          params: await ctx.params,
          query: new URL(req.url).searchParams,
          body: async (schema) => schema.parse(await readJson(req)),
        }),
        deadline ?? (req.method === "GET" ? 12_000 : 20_000),
        req.method === "GET",
      );
      return result instanceof Response
        ? result
        : NextResponse.json(result ?? { ok: true }, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      return errorResponse(error);
    }
  };
}
