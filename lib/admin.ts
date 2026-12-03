import type { SessionUser } from "@/lib/session";

/** The one administrator of the carnet: a verified Google account. */
export const ADMIN_EMAIL = "appcraft31@gmail.com";

export function isAdmin(user: SessionUser | null) {
  return user?.email === ADMIN_EMAIL;
}
