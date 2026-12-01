// lib/auth-client.js
import { createAuthClient } from "better-auth/react";
import { jwtClient } from "better-auth/client/plugins";
import { sentinelClient } from "@better-auth/infra/client";

export const authClient = createAuthClient({
  plugins: [
    jwtClient(),
    sentinelClient({
      autoSolveChallenge: true,
    }),
  ],
});

// 👇 ADD THIS LINE: Destructure and export the hooks you need
export const { useSession, signOut, signIn, signUp } = authClient;