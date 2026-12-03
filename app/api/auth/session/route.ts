import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { cookieOptions, getSessionUser, sameOrigin, SESSION_COOKIE } from "@/lib/session";

export async function GET(request: Request) {
  const user = await getSessionUser(request);
  // The administrator is defined once, in lib/admin.ts.
  const admin = isAdmin(user);
  return Response.json({ user: user ? { name: user.name } : null, isAdmin: admin }, { headers: { "Cache-Control": "no-store" } });
}

/** Signs out by dropping the session cookie. */
export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Origine de la requête refusée." }, { status: 403 });
  const response = NextResponse.json({ signedOut: true });
  response.cookies.set(SESSION_COOKIE, "", cookieOptions(0));
  return response;
}
