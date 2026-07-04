"use server";

import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fromISODate } from "@/lib/dates";

async function requireUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user) throw new Error("Neprihlásený používateľ");
  return session.user;
}

export async function updateMealPlanDate(id: string, dateISO: string) {
  await requireUser();
  await prisma.mealPlan.update({
    where: { id },
    data: { date: fromISODate(dateISO), confirmedByUser: true },
  });
  revalidatePath("/");
}

export async function updateMealPlanServings(id: string, servings: number) {
  await requireUser();
  if (!Number.isInteger(servings) || servings < 1 || servings > 50) {
    throw new Error("Neplatný počet porcií");
  }
  await prisma.mealPlan.update({ where: { id }, data: { servings } });
  revalidatePath("/");
}

export async function deleteMealPlan(id: string) {
  await requireUser();
  await prisma.mealPlan.delete({ where: { id } });
  revalidatePath("/");
}
