import { NextResponse } from "next/server";

/**
 * Voliteľný hook na periodickú aktualizáciu cien (Vercel Cron alebo
 * manuálne spustenie). Zámerne NEobsahuje live scraping e-shopov Lidl /
 * Kaufland / Tesco – ten je krehký (menia sa štruktúry stránok, ceny sa
 * líšia podľa lokality a môže porušovať podmienky používania).
 *
 * Ak si v budúcnosti zaobstaráš spoľahlivý zdroj dát (oficiálne API,
 * exportovaný cenník…), implementuj ho tu: pre každú surovinu zavolaj
 * zdroj a zapíš výsledok cez prisma.storePrice.upsert – rovnako ako to
 * robí admin formulár v Nastaveniach → Ceny. POZOR: takto získané ceny
 * môžu byť neaktuálne; UI preto pri každej cene zobrazuje `updatedAt`.
 *
 * Endpoint je chránený hlavičkou Authorization: Bearer ${CRON_SECRET}
 * (Vercel Cron ju pri nastavenom CRON_SECRET posiela automaticky).
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json({
    ok: true,
    message:
      "Automatický zdroj cien nie je nakonfigurovaný. Ceny sa spravujú v Nastavenia → Ceny; tento endpoint je pripravený na napojenie budúceho zdroja dát.",
    updated: 0,
  });
}
