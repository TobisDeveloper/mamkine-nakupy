"use server";

import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { normalizeName } from "@/lib/shoppingList";

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "admin") {
    throw new Error("Len pre admina");
  }
  return session.user;
}

const priceSchema = z.object({
  ingredientName: z.string().trim().min(1).max(120),
  store: z.enum(["LIDL", "KAUFLAND", "TESCO"]),
  price: z.number().positive().max(10_000),
});

/** Zadanie/úprava ceny suroviny v obchode – primárny zdroj cenových dát. */
export async function upsertStorePriceAction(raw: {
  ingredientName: string;
  store: "LIDL" | "KAUFLAND" | "TESCO";
  price: number;
}) {
  await requireAdmin();
  const data = priceSchema.parse(raw);
  const name = normalizeName(data.ingredientName);

  await prisma.storePrice.upsert({
    where: { ingredientName_store: { ingredientName: name, store: data.store } },
    create: { ingredientName: name, store: data.store, price: data.price },
    update: { price: data.price },
  });

  revalidatePath("/nastavenia/ceny");
  revalidatePath("/nakup");
}

export async function deleteStorePriceAction(id: string) {
  await requireAdmin();
  await prisma.storePrice.delete({ where: { id } });
  revalidatePath("/nastavenia/ceny");
  revalidatePath("/nakup");
}
