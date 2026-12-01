// lib/auth.js
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { jwt } from "better-auth/plugins";
import { MongoClient } from "mongodb";

const client = new MongoClient(process.env.MONGODB_URI);
const db = client.db(process.env.MONGODB_DB_NAME);

export const auth = betterAuth({
  database: mongodbAdapter(db, { client }),
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    },
  },
  plugins: [jwt()],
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
          // Better Auth automatically creates the user on first OAuth sign-in.
          // Add any extra business logic here (welcome email, related records, etc.).
        },
      },
    },
  },
});