import { NextResponse } from "next/server";
import { cookieOptions, createSessionToken, googleClient, OAUTH_COOKIE, readOAuthCookie, SESSION_COOKIE, SESSION_MAX_AGE, verifyGoogleIdToken } from "@/lib/session";

/** Google sends the visitor back here: the code is exchanged for an ID token, then the session cookie is set. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const saved = readOAuthCookie(request);
  const response = NextResponse.redirect(new URL(saved?.next ?? "/", url.origin));
  response.cookies.set(OAUTH_COOKIE, "", cookieOptions(0));
  const code = url.searchParams.get("code");
  // A cancelled sign-in, or a state that does not match this browser's, signs nobody in.
  if (!saved || !code || url.searchParams.get("state") !== saved.state) return response;
  try {
    const client = googleClient();
    const tokens = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ code, client_id: client.id, client_secret: client.secret, redirect_uri: `${url.origin}/api/auth/callback`, grant_type: "authorization_code", code_verifier: saved.verifier }),
      signal: AbortSignal.timeout(8000),
    });
    if (!tokens.ok) return response;
    const { id_token: idToken } = await tokens.json() as { id_token?: unknown };
    const user = typeof idToken === "string" ? await verifyGoogleIdToken(idToken, client.id) : null;
    if (user) response.cookies.set(SESSION_COOKIE, await createSessionToken(user), cookieOptions(SESSION_MAX_AGE));
  } catch { /* The visitor comes back signed out; the page says the sign-in failed. */ }
  return response;
}
