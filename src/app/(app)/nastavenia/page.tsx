import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import SettingsPanel, { type UserDTO } from "@/components/SettingsPanel";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");

  const me = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!me) redirect("/login");

  const isAdmin = me.role === "admin";
  const users: UserDTO[] = isAdmin
    ? (
        await prisma.user.findMany({ orderBy: { createdAt: "asc" } })
      ).map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        isActive: u.isActive,
      }))
    : [];

  return (
    <main>
      <header className="mb-4 flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold">Nastavenia</h1>
        {isAdmin && (
          <Link href="/nastavenia/ceny" className="btn-secondary px-3.5 py-2 text-sm">
            🏷️ Cenník obchodov
          </Link>
        )}
      </header>
      <SettingsPanel
        me={{ name: me.name, email: me.email, role: me.role, familySize: me.familySize }}
        users={users}
      />
    </main>
  );
}
