import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import PriceManager, { type PriceRow } from "@/components/PriceManager";

export const dynamic = "force-dynamic";

export default async function PricesPage() {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "admin") redirect("/nastavenia");

  const prices = await prisma.storePrice.findMany({
    orderBy: [{ ingredientName: "asc" }, { price: "asc" }],
  });

  const rows: PriceRow[] = prices.map((p) => ({
    id: p.id,
    ingredientName: p.ingredientName,
    store: p.store,
    price: p.price,
    updatedAt: p.updatedAt.toISOString(),
  }));

  return (
    <main>
      <header className="mb-4">
        <Link href="/nastavenia" className="text-sm font-semibold text-terra-500">
          ‹ Nastavenia
        </Link>
        <h1 className="font-display text-2xl font-bold">Cenník obchodov</h1>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          Orientačné ceny v Lidl, Kaufland a Tesco. Ceny dopĺňaš ručne – appka
          z nich počíta najlacnejší obchod pre nákupný zoznam.
        </p>
      </header>
      <PriceManager prices={rows} />
    </main>
  );
}
