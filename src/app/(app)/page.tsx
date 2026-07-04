import Link from "next/link";
import { prisma } from "@/lib/prisma";
import Calendar, { type PlanDTO } from "@/components/Calendar";
import { toISODate } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const plans = await prisma.mealPlan.findMany({
    include: {
      recipe: { select: { id: true, title: true, sourceUrl: true, sourceType: true } },
    },
    orderBy: { date: "asc" },
  });

  const dto: PlanDTO[] = plans.map((p) => ({
    id: p.id,
    date: toISODate(p.date),
    servings: p.servings,
    recipe: p.recipe,
  }));

  return (
    <main>
      <header className="mb-4 flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold">
          <span className="mr-1.5">🧺</span>Mamkine nákupy
        </h1>
        <Link href="/recepty/novy" className="btn-primary px-3.5 py-2 text-sm">
          + Recept
        </Link>
      </header>
      <Calendar plans={dto} />
    </main>
  );
}
