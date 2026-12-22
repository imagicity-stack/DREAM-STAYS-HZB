import { draftMode } from "next/headers";
import { NextResponse } from "next/server";
import { can } from "@/lib/permissions";
import { errorResponse } from "@/server/http";
import { AppError } from "@/server/errors";
import { getStaff } from "@/server/session";

/** /api/preview?path=/stay turns private preview on. ?off=1 turns it off. */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const raw = url.searchParams.get("path") ?? "/";
    const path = /^\/(?![/\\])[\w\-/#]*$/.test(raw) ? raw : "/";
    const mode = await draftMode();
    if (url.searchParams.has("off")) mode.disable();
    else {
      const staff = await getStaff();
      if (!staff) throw new AppError(401, "signed_out", "Sign in to preview drafts.");
      if (!can(staff.role, "content", "view") && !can(staff.role, "rooms", "manage")) throw new AppError(403, "forbidden", "Your role does not allow previews.");
      mode.enable();
    }
    return new NextResponse(null, { status: 307, headers: { Location: path, "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
