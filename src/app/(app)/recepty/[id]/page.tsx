import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { toISODate, formatDateSK } from "@/lib/dates";
import RecipeActions from "@/components/RecipeActions";

export const dynamic = "force-dynamic";

function formatQty(q: number | null, unit: string | null) {
  if (q === null) return unit ?? "";
  const num = Number.isInteger(q) ? String(q) : q.toFixed(2).replace(/\.?0+$/, "");
  return unit ? `${num} ${unit}` : num;
}

export default async function RecipeDetailPage({ params }: { params: { id: string } }) {
  const recipe = await prisma.recipe.findUnique({
    where: { id: params.id },
    include: {
      ingredients: true,
      mealPlans: { orderBy: { date: "asc" } },
      author: { select: { name: true } },
    },
  });
  if (!recipe) notFound();

  return (
    <main className="space-y-4">
      <header>
        <h1 className="font-display text-2xl font-bold">{recipe.title}</h1>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          {recipe.servings} porcií · pridal(a) {recipe.author.name}
        </p>
        {recipe.sourceUrl && (
          <a
            href={recipe.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-block truncate text-sm font-semibold text-terra-500 underline-offset-2 hover:underline"
          >
            {recipe.sourceType === "tiktok" ? "🎬 Pozrieť TikTok video" : "🔗 Otvoriť zdroj"} ↗
          </a>
        )}
      </header>

      <section className="card p-5">
        <h2 className="label">Suroviny</h2>
        <ul className="divide-y" style={{ borderColor: "var(--border)" }}>
          {recipe.ingredients.map((i) => (
            <li key={i.id} className="flex items-baseline justify-between gap-3 py-2">
              <span>{i.name}</span>
              <span className="shrink-0 text-sm font-bold" style={{ color: "var(--muted)" }}>
                {formatQty(i.quantity, i.unit)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {recipe.instructions && (
        <section className="card p-5">
          <h2 className="label">Postup</h2>
          <p className="whitespace-pre-wrap text-[15px] leading-relaxed">
            {recipe.instructions}
          </p>
        </section>
      )}

      {recipe.mealPlans.length > 0 && (
        <section className="card p-5">
          <h2 className="label">V kalendári</h2>
          <ul className="space-y-1 text-sm">
            {recipe.mealPlans.map((p) => (
              <li key={p.id}>
                📅 {formatDateSK(toISODate(p.date))} · {p.servings} porcií
              </li>
            ))}
          </ul>
        </section>
      )}

      <RecipeActions recipeId={recipe.id} />
    </main>
  );
}
