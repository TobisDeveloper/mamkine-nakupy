import Link from "next/link";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const PERIODS = [
  { key: "mesiac", label: "Posledný mesiac", days: 30 },
  { key: "rok", label: "Posledný rok", days: 365 },
  { key: "vzdy", label: "Vždy", days: null },
] as const;

const STORE_LABELS: Record<string, string> = { LIDL: "Lidl", KAUFLAND: "Kaufland", TESCO: "Tesco" };

export default async function StatsPage({
  searchParams,
}: {
  searchParams: { obdobie?: string; smer?: string };
}) {
  const period = PERIODS.find((p) => p.key === searchParams.obdobie) ?? PERIODS[2];
  const ascending = searchParams.smer === "hore";

  const where = period.days
    ? { boughtAt: { gte: new Date(Date.now() - period.days * 86_400_000) } }
    : {};

  const purchases = await prisma.purchaseHistory.findMany({ where });

  const counts = new Map<string, { count: number; spent: number }>();
  for (const p of purchases) {
    const entry = counts.get(p.ingredientName) ?? { count: 0, spent: 0 };
    entry.count += 1;
    entry.spent += p.price ?? 0;
    counts.set(p.ingredientName, entry);
  }
  const ranking = [...counts.entries()]
    .map(([name, v]) => ({ name, ...v }))
    .sort((a, b) => (ascending ? a.count - b.count : b.count - a.count));

  const max = Math.max(1, ...ranking.map((r) => r.count));
  const totalSpent = purchases.reduce((sum, p) => sum + (p.price ?? 0), 0);

  const query = (obdobie: string, smer: string) =>
    `/statistiky?obdobie=${obdobie}${smer === "hore" ? "&smer=hore" : ""}`;

  return (
    <main>
      <header className="mb-4">
        <h1 className="font-display text-2xl font-bold">Štatistiky</h1>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          Najčastejšie kupované suroviny z histórie nákupov.
        </p>
      </header>

      {/* Filter obdobia */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {PERIODS.map((p) => (
          <Link
            key={p.key}
            href={query(p.key, searchParams.smer ?? "")}
            className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
              p.key === period.key
                ? "bg-terra-500 text-white shadow-sm"
                : "border hover:border-terra-300"
            }`}
            style={
              p.key === period.key
                ? undefined
                : { backgroundColor: "var(--card)", borderColor: "var(--border)" }
            }
          >
            {p.label}
          </Link>
        ))}
        <Link
          href={query(period.key, ascending ? "" : "hore")}
          className="btn-ghost ml-auto text-terra-500"
          aria-label="Prepnúť smer zoradenia"
        >
          {ascending ? "↑ od najmenej" : "↓ od najviac"}
        </Link>
      </div>

      {ranking.length === 0 ? (
        <div className="card p-8 text-center" style={{ color: "var(--muted)" }}>
          <p className="mb-1 text-3xl">📊</p>
          <p className="text-sm">
            Zatiaľ žiadne nákupy v tomto období. Štatistiky sa objavia po prvom
            potvrdenom nákupe.
          </p>
        </div>
      ) : (
        <>
          {/* Súhrn */}
          <div className="mb-4 grid grid-cols-2 gap-3">
            <div className="card p-4">
              <p className="text-xs font-bold uppercase tracking-wide" style={{ color: "var(--muted)" }}>
                Nákupov
              </p>
              <p className="font-display text-3xl font-bold">{purchases.length}</p>
            </div>
            <div className="card p-4">
              <p className="text-xs font-bold uppercase tracking-wide" style={{ color: "var(--muted)" }}>
                Minuté (odhad)
              </p>
              <p className="font-display text-3xl font-bold">
                {totalSpent.toFixed(2)}
                <span className="text-lg"> €</span>
              </p>
            </div>
          </div>

          {/* Rebríček – horizontálny bar chart */}
          <div className="card p-5">
            <ul className="space-y-3">
              {ranking.map((r) => (
                <li
                  key={r.name}
                  className="group rounded-lg transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.05]"
                  title={`${r.name}: ${r.count}× kúpené${r.spent > 0 ? `, spolu ~${r.spent.toFixed(2)} €` : ""}`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-semibold capitalize">{r.name}</span>
                    <span className="shrink-0 text-sm font-bold" style={{ color: "var(--muted)" }}>
                      {r.count}×
                    </span>
                  </div>
                  <div
                    className="mt-1 h-2.5 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: "var(--border)" }}
                  >
                    <div
                      className="h-full rounded-full bg-terra-500 transition-all group-hover:bg-terra-600"
                      style={{ width: `${(r.count / max) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Tabuľkový pohľad s obchodmi */}
          <details className="mt-4">
            <summary className="btn-ghost cursor-pointer">Detailná tabuľka</summary>
            <div className="card mt-2 overflow-x-auto p-4">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide" style={{ color: "var(--muted)" }}>
                    <th className="pb-2 pr-3 font-bold">Surovina</th>
                    <th className="pb-2 pr-3 text-right font-bold">Počet</th>
                    <th className="pb-2 text-right font-bold">Minuté</th>
                  </tr>
                </thead>
                <tbody>
                  {ranking.map((r) => (
                    <tr key={r.name} className="border-t" style={{ borderColor: "var(--border)" }}>
                      <td className="py-2 pr-3 capitalize">{r.name}</td>
                      <td className="py-2 pr-3 text-right font-semibold">{r.count}</td>
                      <td className="py-2 text-right" style={{ color: "var(--muted)" }}>
                        {r.spent > 0 ? `${r.spent.toFixed(2)} €` : "–"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </main>
  );
}
