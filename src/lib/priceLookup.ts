import { prisma } from "@/lib/prisma";
import { normalizeName } from "@/lib/shoppingList";
import type { Store } from "@prisma/client";

/**
 * Cenový modul – zisťuje orientačné ceny surovín v Lidl / Kaufland / Tesco.
 *
 * DÔLEŽITÉ – prečo tu nie je live scraping e-shopov:
 * priamy scraping stránok veľkých reťazcov je krehký (štruktúry sa menia,
 * ceny závisia od lokality/skladu a môže to porušovať ich podmienky).
 * Primárnym zdrojom je preto tabuľka StorePrice v DB, ktorú admin
 * priebežne dopĺňa cez formulár v Nastaveniach → Ceny.
 *
 * Rozhranie je ale pripravené aj na automatické dopĺňanie: stačí
 * implementovať ďalší "provider" s rovnakou signatúrou ako
 * `dbPriceProvider` a zapojiť ho do `lookupPrices` (napr. periodický
 * job cez /api/cron/prices). Ceny z takého zdroja môžu byť NEAKTUÁLNE –
 * v UI vždy zobrazujeme `updatedAt`, aby bolo jasné, aká stará cena je.
 */

export const STORES: Store[] = ["LIDL", "KAUFLAND", "TESCO"];

export const STORE_LABELS: Record<Store, string> = {
  LIDL: "Lidl",
  KAUFLAND: "Kaufland",
  TESCO: "Tesco",
};

export type PriceQuote = {
  store: Store;
  price: number;
  updatedAt: Date;
};

export type PriceLookupResult = {
  ingredientName: string;
  quotes: PriceQuote[];
  /** najlacnejšia dostupná cena, ak nejaká existuje */
  cheapest: PriceQuote | null;
};

/** Primárny provider – manuálne/priebežne udržiavaná tabuľka v DB. */
async function dbPriceProvider(names: string[]): Promise<Map<string, PriceQuote[]>> {
  const rows = await prisma.storePrice.findMany({
    where: { ingredientName: { in: names } },
  });
  const map = new Map<string, PriceQuote[]>();
  for (const row of rows) {
    const list = map.get(row.ingredientName) ?? [];
    list.push({ store: row.store, price: row.price, updatedAt: row.updatedAt });
    map.set(row.ingredientName, list);
  }
  return map;
}

/** Vyhľadá ceny pre jednu surovinu. */
export async function lookupPrice(ingredientName: string): Promise<PriceLookupResult> {
  const results = await lookupPrices([ingredientName]);
  return results[0];
}

/** Hromadné vyhľadanie cien (jeden DB dotaz pre celý nákupný zoznam). */
export async function lookupPrices(ingredientNames: string[]): Promise<PriceLookupResult[]> {
  const normalized = ingredientNames.map(normalizeName);
  const map = await dbPriceProvider(normalized);

  return normalized.map((name) => {
    const quotes = (map.get(name) ?? []).sort((a, b) => a.price - b.price);
    return {
      ingredientName: name,
      quotes,
      cheapest: quotes[0] ?? null,
    };
  });
}
