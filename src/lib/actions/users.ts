"use server";

import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function requireUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user) throw new Error("Neprihlásený používateľ");
  return session.user;
}

async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "admin") throw new Error("Len pre admina");
  return user;
}

const passwordSchema = z
  .string()
  .min(8, "Heslo musí mať aspoň 8 znakov")
  .max(100);

/** Zmena vlastného hesla – vyžaduje zadanie starého hesla. */
export async function changePasswordAction(oldPassword: string, newPassword: string) {
  const user = await requireUser();
  const parsed = passwordSchema.safeParse(newPassword);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0].message };
  }

  const dbUser = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  const valid = await bcrypt.compare(oldPassword, dbUser.passwordHash);
  if (!valid) {
    return { ok: false as const, error: "Staré heslo nesedí." };
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(newPassword, 12) },
  });
  return { ok: true as const };
}

/** Počet členov rodiny = predvolený počet porcií pri novom recepte. */
export async function setFamilySizeAction(size: number) {
  const user = await requireUser();
  if (!Number.isInteger(size) || size < 1 || size > 20) {
    throw new Error("Neplatný počet");
  }
  await prisma.user.update({ where: { id: user.id }, data: { familySize: size } });
  revalidatePath("/nastavenia");
}

const createUserSchema = z.object({
  name: z.string().trim().min(1, "Chýba meno").max(80),
  email: z.string().trim().toLowerCase().email("Neplatný email"),
  password: passwordSchema,
});

/** Admin vytvorí nový účet (meno, email, dočasné heslo). */
export async function createUserAction(raw: { name: string; email: string; password: string }) {
  await requireAdmin();
  const parsed = createUserSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0].message };
  }
  const { name, email, password } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return { ok: false as const, error: "Účet s týmto emailom už existuje." };
  }

  await prisma.user.create({
    data: { name, email, passwordHash: await bcrypt.hash(password, 12), role: "member" },
  });
  revalidatePath("/nastavenia");
  return { ok: true as const };
}

/** Admin deaktivuje/aktivuje účet (deaktivovaný sa nevie prihlásiť). */
export async function toggleUserActiveAction(userId: string) {
  const admin = await requireAdmin();
  if (userId === admin.id) throw new Error("Vlastný účet nemôžeš deaktivovať");
  const target = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  await prisma.user.update({
    where: { id: userId },
    data: { isActive: !target.isActive },
  });
  revalidatePath("/nastavenia");
}

/** Admin zmaže účet. */
export async function deleteUserAction(userId: string) {
  const admin = await requireAdmin();
  if (userId === admin.id) throw new Error("Vlastný účet nemôžeš zmazať");
  await prisma.user.delete({ where: { id: userId } });
  revalidatePath("/nastavenia");
}
