// components/providers/auth-provider.tsx (or .js)
export default function AuthProvider({ children }) {
  // Better Auth manages its own state globally via the authClient.
  // No SessionProvider wrapper is needed or supported.
  return <>{children}</>;
}