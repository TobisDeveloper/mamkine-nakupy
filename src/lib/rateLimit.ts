import { prisma } from "@/lib/prisma";

/**
 * Ochrana loginu proti brute-force.
 *
 * Limity sa počítajú z tabuľky LoginAttempt (funguje aj v serverless
 * prostredí Vercelu, kde in-memory počítadlá neprežijú medzi requestami):
 *  - max 5 neúspešných pokusov z jednej IP za 15 minút
 *  - max 5 neúspešných pokusov na jeden email za 15 minút
 * Po prekročení je login dočasne zablokovaný (lockout 15 minút od
 * posledného neúspešného pokusu).
 */
const WINDOW_MINUTES = 15;
const MAX_ATTEMPTS = 5;

export type RateLimitResult =
  | { blocked: false }
  | { blocked: true; reason: "ip" | "email"; retryAfterMinutes: number };

export async function checkLoginRateLimit(email: string, ip: string): Promise<RateLimitResult> {
  const since = new Date(Date.now() - WINDOW_MINUTES * 60_000);

  const [byEmail, byIp] = await Promise.all([
    prisma.loginAttempt.findMany({
      where: { email: email.toLowerCase(), success: false, createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.loginAttempt.findMany({
      where: { ip, success: false, createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const retryAfter = (attempts: { createdAt: Date }[]) => {
    const last = attempts[0]?.createdAt ?? new Date();
    const unlockAt = last.getTime() + WINDOW_MINUTES * 60_000;
    return Math.max(1, Math.ceil((unlockAt - Date.now()) / 60_000));
  };

  if (byEmail.length >= MAX_ATTEMPTS) {
    return { blocked: true, reason: "email", retryAfterMinutes: retryAfter(byEmail) };
  }
  if (byIp.length >= MAX_ATTEMPTS) {
    return { blocked: true, reason: "ip", retryAfterMinutes: retryAfter(byIp) };
  }
  return { blocked: false };
}

/** Zaloguje pokus o prihlásenie (timestamp + IP) pre audit aj rate limiting. */
export async function recordLoginAttempt(email: string, ip: string, success: boolean) {
  await prisma.loginAttempt.create({
    data: { email: email.toLowerCase(), ip, success },
  });
  // Po úspešnom prihlásení vynulujeme neúspešné pokusy daného účtu.
  if (success) {
    await prisma.loginAttempt.deleteMany({
      where: { email: email.toLowerCase(), success: false },
    });
  }
}
