"use client";

import { useEffect, useRef } from "react";
import { useSession } from "@/lib/auth-client";
import posthog from "posthog-js";

// Links the signed-in Better Auth user to their PostHog person, and unlinks on
// sign-out. PostHog itself is initialized once in instrumentation-client.js.
export default function PostHogIdentify() {
  const sessionResult = useSession();
  const session = sessionResult?.data ?? null;
  const isLoading = sessionResult?.isPending === true;

  const identifiedId = useRef(null);

  const userId = session?.user?.id;
  const userEmail = session?.user?.email;
  const userName = session?.user?.name;

  useEffect(() => {
    if (isLoading) return;

    if (userId) {
      // Guard against re-identifying on every session refresh.
      if (identifiedId.current !== userId) {
        posthog.identify(userId, { email: userEmail, name: userName });
        identifiedId.current = userId;
      }
    } else if (identifiedId.current !== null) {
      // Was identified, now signed out — reset to an anonymous person.
      posthog.reset();
      identifiedId.current = null;
    }
  }, [userId, userEmail, userName, isLoading]);

  return null;
}
