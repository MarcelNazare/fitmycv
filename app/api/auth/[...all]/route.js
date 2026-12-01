// app/api/auth/[...all]/route.js
import { auth } from "@/lib/auth"; // Adjust path if needed
import { toNextJsHandler } from "better-auth/next-js";

export const { GET, POST } = toNextJsHandler(auth);