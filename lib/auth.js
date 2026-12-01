// lib/auth.js
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { jwt } from "better-auth/plugins";
import { dash } from "@better-auth/infra"; // Correct import path
import { MongoClient } from "mongodb";

if (!process.env.MONGODB_URI) {
  throw new Error("MONGODB_URI is missing from environment variables");
}

const client = new MongoClient(process.env.MONGODB_URI);
const db = client.db(process.env.MONGODB_DB_NAME);

export const auth = betterAuth({
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  database: mongodbAdapter(db, { client }),
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    },
  },
  plugins: [
    jwt({
      jwt: {
        definePayload: async ({ user }) => ({
          role: user.role,
          isPremium: user.isPremium ?? false,
          subscriptionStatus: user.subscriptionStatus ?? null,
          subscriptionCurrentPeriodEnd: user.subscriptionCurrentPeriodEnd ?? null,
        }),
      },
    }),
    // Connects your app to the Better Auth Infrastructure dashboard
    dash({
      apiKey: process.env.BETTER_AUTH_API_KEY,
    }),
  ],
  user: {
    additionalFields: {
      role: { type: "string", input: false },
      isPremium: { type: "boolean", input: false, defaultValue: false },
      subscriptionStatus: { type: "string", required: false, input: false },
      subscriptionCurrentPeriodEnd: {
        type: "string",
        required: false,
        input: false,
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          // Optional: add business logic for new users here
        },
      },
    },
  },
});