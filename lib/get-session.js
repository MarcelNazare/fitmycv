import { auth } from "@/lib/auth";

/** Resolve the Better Auth session for an incoming App Router request. */
export function getSession(request) {
  return auth.api.getSession({ headers: request.headers });
}
