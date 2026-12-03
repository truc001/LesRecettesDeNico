import { NextResponse } from "next/server";
import { cookieOptions, googleClient, OAUTH_COOKIE, safeNext } from "@/lib/session";

const base64url = (bytes: ArrayBuffer | Uint8Array) => Buffer.from(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)).toString("base64url");

/** Starts Google sign-in: remembers state, PKCE verifier and return path, then hands over to Google. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = safeNext(url.searchParams.get("next"));
  let clientId: string;
  try { clientId = googleClient().id; }
  catch { return NextResponse.redirect(new URL(next, url.origin)); }
  const state = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = base64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  const google = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  google.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${url.origin}/api/auth/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  const response = NextResponse.redirect(google);
  response.cookies.set(OAUTH_COOKIE, JSON.stringify({ state, verifier, next }), cookieOptions(10 * 60));
  return response;
}
