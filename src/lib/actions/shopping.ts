"use server";

import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { lookupPrices } from "@/lib/priceLookup";
import { normalizeName } from "@/lib/shoppingList";

async function requireUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user) throw new Error("Neprihlásený používateľ");
  return session.user;
}

/**
 * Označí vybrané položky ako kúpené: uloží snapshot cien (odporúčaný
 * obchod, cena, porovnanie) a zapíše nákup do PurchaseHistory.
 */
export async function confirmPurchaseAction(itemIds: string[]) {
  await requireUser();
  if (itemIds.length === 0) return;

  const items = await prisma.shoppingListItem.findMany({
    where: { id: { in: itemIds }, isBought: false },
  });
  if (items.length === 0) return;

  const priceResults = await lookupPrices(items.map((i) => i.ingredientName));
  const priceByName = new Map(priceResults.map((r) => [r.ingredientName, r]));
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    for (const item of items) {
      const lookup = priceByName.get(item.ingredientName);
      const cheapest = lookup?.cheapest ?? null;

      await tx.shoppingListItem.update({
        where: { id: item.id },
        data: {
          isBought: true,
          boughtAt: now,
          recommendedStore: cheapest?.store ?? null,
          recommendedPrice: cheapest?.price ?? null,
          priceComparison: lookup
            ? lookup.quotes.map((q) => ({
                store: q.store,
                price: q.price,
                updatedAt: q.updatedAt.toISOString(),
              }))
            : undefined,
        },
      });

      await tx.purchaseHistory.create({
        data: {
          ingredientName: item.ingredientName,
          boughtAt: now,
          store: cheapest?.store ?? null,
          price: cheapest?.price ?? null,
        },
      });
    }
  });

  revalidatePath("/nakup");
  revalidatePath("/statistiky");
}

/** Rýchla cesta – označí všetky nekúpené položky ako kúpené naraz. */
export async function markAllBoughtAction() {
  await requireUser();
  const items = await prisma.shoppingListItem.findMany({
    where: { isBought: false },
    select: { id: true },
  });
  await confirmPurchaseAction(items.map((i) => i.id));
}

/** Manuálne pridanie položky do zoznamu (mimo receptu). */
export async function addManualItemAction(name: string, quantity: number | null, unit: string | null) {
  await requireUser();
  const clean = normalizeName(name);
  if (!clean || clean.length > 120) throw new Error("Neplatný názov");

  const existing = await prisma.shoppingListItem.findFirst({
    where: { ingredientName: clean, unit: unit?.toLowerCase() || null, isBought: false },
  });
  if (existing) {
    await prisma.shoppingListItem.update({
      where: { id: existing.id },
      data: {
        quantity:
          existing.quantity !== null && quantity !== null
            ? existing.quantity + quantity
            : existing.quantity ?? quantity,
      },
    });
  } else {
    await prisma.shoppingListItem.create({
      data: { ingredientName: clean, quantity, unit: unit?.toLowerCase() || null },
    });
  }
  revalidatePath("/nakup");
}

export async function deleteShoppingItemAction(id: string) {
  await requireUser();
  await prisma.shoppingListItem.delete({ where: { id } });
  revalidatePath("/nakup");
}
