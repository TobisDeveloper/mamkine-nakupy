export { default } from "next-auth/middleware";

// Všetko okrem loginu a NextAuth API vyžaduje prihlásenie.
export const config = {
  matcher: ["/((?!api/auth|login|_next/static|_next/image|favicon|icon|manifest).*)"],
};
