import { createRemoteJWKSet, jwtVerify, SignJWT } from "jose";

/**
 * Google sign-in without Firebase: the server runs the OAuth code flow itself
 * (PKCE + state), checks the ID token Google returns, then keeps the visitor
 * signed in with its own signed, httpOnly session cookie.
 */
export type SessionUser = { email: string; uid: string; name: string };

const isProd = process.env.NODE_ENV === "production";
// __Host- cookies must be Secure, which plain http://localhost does not allow in every browser.
export const SESSION_COOKIE = isProd ? "__Host-nico-session" : "nico-session";
export const OAUTH_COOKIE = isProd ? "__Host-nico-oauth" : "nico-oauth";
const SESSION_DAYS = 30;
const ISSUER = "lesrecettesdenico";

const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"), { cacheMaxAge: 60 * 60 * 1000, timeoutDuration: 5000 });

function sessionKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET (32 caractères minimum) doit être configuré.");
  return new TextEncoder().encode(secret);
}

export function googleClient() {
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!id || !secret) throw new Error("GOOGLE_CLIENT_ID et GOOGLE_CLIENT_SECRET doivent être configurés.");
  return { id, secret };
}

export function cookieOptions(maxAge: number) {
  return { httpOnly: true, secure: isProd, sameSite: "lax" as const, path: "/", maxAge };
}

/** A same-site path to come back to after signing in; anything else falls back to the home page. */
export function safeNext(value: string | null) {
  return value && value.length <= 512 && /^\/(?![/\\])/.test(value) && !/[\\\u0000-\u001f]/.test(value) ? value : "/";
}

/** True when a state-changing request comes from the site itself. */
export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try { return new URL(origin).host === host; } catch { return false; }
}

function readCookie(request: Request, name: string) {
  for (const part of request.headers.get("cookie")?.split(";") ?? []) {
    const index = part.indexOf("=");
    if (index > 0 && part.slice(0, index).trim() === name) return decodeURIComponent(part.slice(index + 1).trim());
  }
  return null;
}

export async function createSessionToken(user: SessionUser) {
  return new SignJWT({ email: user.email, name: user.name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.uid)
    .setIssuer(ISSUER)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(sessionKey());
}

export const SESSION_MAX_AGE = SESSION_DAYS * 24 * 60 * 60;

/** The signed-in visitor, or null. State-changing requests must also come from the site itself. */
export async function getSessionUser(request: Request): Promise<SessionUser | null> {
  if (!["GET", "HEAD"].includes(request.method) && !sameOrigin(request)) return null;
  const token = readCookie(request, SESSION_COOKIE);
  if (!token || token.length > 4096) return null;
  try {
    const { payload } = await jwtVerify(token, sessionKey(), { algorithms: ["HS256"], issuer: ISSUER, requiredClaims: ["exp", "sub"] });
    if (typeof payload.sub !== "string" || typeof payload.email !== "string" || !payload.email) return null;
    return { uid: payload.sub, email: payload.email, name: typeof payload.name === "string" ? payload.name : "" };
  } catch { return null; }
}

/** Identity carried by the ID token Google returned for this site; only verified addresses count. */
export async function verifyGoogleIdToken(idToken: string, clientId: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(idToken, googleKeys, { algorithms: ["RS256"], audience: clientId, issuer: ["https://accounts.google.com", "accounts.google.com"], requiredClaims: ["exp", "sub"] });
    const email = typeof payload.email === "string" ? payload.email.toLowerCase() : "";
    if (typeof payload.sub !== "string" || !payload.sub || payload.email_verified !== true || !email) return null;
    return { uid: payload.sub, email, name: typeof payload.name === "string" ? payload.name.slice(0, 80) : "" };
  } catch { return null; }
}

export function readOAuthCookie(request: Request): { state: string; verifier: string; next: string } | null {
  try {
    const value = JSON.parse(readCookie(request, OAUTH_COOKIE) ?? "null") as Record<string, unknown> | null;
    if (typeof value?.state !== "string" || typeof value.verifier !== "string" || typeof value.next !== "string") return null;
    return { state: value.state, verifier: value.verifier, next: safeNext(value.next) };
  } catch { return null; }
}
