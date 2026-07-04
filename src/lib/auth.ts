import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { checkLoginRateLimit, recordLoginAttempt } from "@/lib/rateLimit";

/**
 * NextAuth s Credentials providerom – žiadna verejná registrácia,
 * účty vytvára iba admin. Session je JWT v secure httpOnly cookie,
 * CSRF ochranu rieši NextAuth automaticky (csrf token na /api/auth/*).
 */
export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Prihlásenie",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Heslo", type: "password" },
      },
      async authorize(credentials, req) {
        const email = credentials?.email?.trim().toLowerCase();
        const password = credentials?.password;
        if (!email || !password) return null;

        const forwarded = req?.headers?.["x-forwarded-for"];
        const ip =
          (typeof forwarded === "string" ? forwarded.split(",")[0]?.trim() : undefined) ??
          "unknown";

        // Rate limiting podľa IP aj emailu; pri lockout-e vraciame chybu.
        const limit = await checkLoginRateLimit(email, ip);
        if (limit.blocked) {
          throw new Error(
            `Priveľa neúspešných pokusov. Skús znova o ${limit.retryAfterMinutes} min.`
          );
        }

        const user = await prisma.user.findUnique({ where: { email } });

        // bcrypt.compare aj pri neexistujúcom účte – rovnaký čas odpovede
        // sťažuje zisťovanie, ktoré emaily existujú.
        const hash =
          user?.passwordHash ??
          "$2a$12$C6UzMDM.H6dfI/f/IKcEeO7ZTKuXjXbXbXbXbXbXbXbXbXbXbXbXa";
        const valid = await bcrypt.compare(password, hash);

        if (!user || !user.isActive || !valid) {
          await recordLoginAttempt(email, ip, false);
          return null;
        }

        await recordLoginAttempt(email, ip, true);
        return { id: user.id, email: user.email, name: user.name, role: user.role };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as { role?: string }).role ?? "member";
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as string;
      }
      return session;
    },
  },
};
