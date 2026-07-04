import { prisma } from "@/lib/prisma";
import { lookupPrices } from "@/lib/priceLookup";
import ShoppingList, { type ItemDTO, type BoughtDTO } from "@/components/ShoppingList";

export const dynamic = "force-dynamic";

export default async function ShoppingPage() {
  const [unbought, bought] = await Promise.all([
    prisma.shoppingListItem.findMany({
      where: { isBought: false },
      orderBy: { createdAt: "asc" },
    }),
    prisma.shoppingListItem.findMany({
      where: { isBought: true },
      orderBy: { boughtAt: "desc" },
      take: 30,
    }),
  ]);

  const priceResults = await lookupPrices(unbought.map((i) => i.ingredientName));
  const priceByName = new Map(priceResults.map((r) => [r.ingredientName, r]));

  const items: ItemDTO[] = unbought.map((i) => ({
    id: i.id,
    name: i.ingredientName,
    quantity: i.quantity,
    unit: i.unit,
    quotes: (priceByName.get(i.ingredientName)?.quotes ?? []).map((q) => ({
      store: q.store,
      price: q.price,
      updatedAt: q.updatedAt.toISOString(),
    })),
  }));

  const boughtDto: BoughtDTO[] = bought.map((b) => ({
    id: b.id,
    name: b.ingredientName,
    quantity: b.quantity,
    unit: b.unit,
    store: b.recommendedStore,
    price: b.recommendedPrice,
    boughtAt: b.boughtAt?.toISOString() ?? null,
  }));

  return (
    <main>
      <header className="mb-4">
        <h1 className="font-display text-2xl font-bold">Nákupný zoznam</h1>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          Ceny sú orientačné – posledné známe ceny z cenníka.
        </p>
      </header>
      <ShoppingList items={items} bought={boughtDto} />
    </main>
  );
}
