import Link from "next/link";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const SOURCE_BADGE: Record<string, string> = {
  tiktok: "🎬 TikTok",
  link: "🔗 Web",
  text: "📝 Text",
};

export default async function RecipesPage() {
  const recipes = await prisma.recipe.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { ingredients: true } } },
  });

  return (
    <main>
      <header className="mb-4 flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold">Recepty</h1>
        <Link href="/recepty/novy" className="btn-primary px-3.5 py-2 text-sm">
          + Pridať recept
        </Link>
      </header>

      {recipes.length === 0 ? (
        <div className="card p-8 text-center" style={{ color: "var(--muted)" }}>
          <p className="mb-1 text-3xl">🍲</p>
          <p className="text-sm">
            Zatiaľ žiadne recepty. Pridaj prvý – text, link alebo TikTok video.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {recipes.map((r) => (
            <li key={r.id}>
              <Link
                href={`/recepty/${r.id}`}
                className="card block p-4 transition hover:border-terra-300 active:scale-[0.99]"
              >
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-lg font-bold">{r.title}</h2>
                  <span
                    className="shrink-0 rounded-full px-2 py-0.5 text-xs font-bold"
                    style={{ backgroundColor: "var(--bg)", color: "var(--muted)" }}
                  >
                    {SOURCE_BADGE[r.sourceType] ?? r.sourceType}
                  </span>
                </div>
                <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
                  {r.servings} porcií · {r._count.ingredients} surovín
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
