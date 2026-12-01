// lib/auth-client.js
import { createAuthClient } from "better-auth/react";
import { jwtClient } from "better-auth/client/plugins";
import { sentinelClient } from "@better-auth/infra/client";

export const authClient = createAuthClient({
  plugins: [
    jwtClient(),
    // Enables automatic PoW challenge solving and device fingerprinting
    sentinelClient({
      autoSolveChallenge: true,
    }),
  ],
});