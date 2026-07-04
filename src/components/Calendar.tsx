"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { MONTHS_SK, WEEKDAYS_SK, toISODate, fromISODate, todayISO, formatDateSK } from "@/lib/dates";
import { updateMealPlanDate, deleteMealPlan } from "@/lib/actions/mealplan";

export type PlanDTO = {
  id: string;
  date: string; // YYYY-MM-DD
  servings: number;
  recipe: { id: string; title: string; sourceUrl: string | null; sourceType: string };
};

export default function Calendar({ plans }: { plans: PlanDTO[] }) {
  const today = todayISO();
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [selected, setSelected] = useState<string>(today);
  const [isPending, startTransition] = useTransition();
  const touchStartX = useRef<number | null>(null);

  const plansByDate = useMemo(() => {
    const map = new Map<string, PlanDTO[]>();
    for (const p of plans) {
      const list = map.get(p.date) ?? [];
      list.push(p);
      map.set(p.date, list);
    }
    return map;
  }, [plans]);

  const weeks = useMemo(() => {
    const first = new Date(cursor.year, cursor.month, 1);
    const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
    // Pondelok = 0
    const startOffset = (first.getDay() + 6) % 7;
    const cells: (string | null)[] = [
      ...Array<null>(startOffset).fill(null),
      ...Array.from({ length: daysInMonth }, (_, i) =>
        toISODate(new Date(cursor.year, cursor.month, i + 1))
      ),
    ];
    while (cells.length % 7 !== 0) cells.push(null);
    const rows: (string | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
    return rows;
  }, [cursor]);

  function shiftMonth(delta: number) {
    setCursor((c) => {
      const d = new Date(c.year, c.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  }

  const selectedPlans = plansByDate.get(selected) ?? [];

  return (
    <div>
      <div
        className="card select-none p-4"
        onTouchStart={(e) => (touchStartX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchStartX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchStartX.current;
          touchStartX.current = null;
          if (Math.abs(dx) > 48) shiftMonth(dx < 0 ? 1 : -1);
        }}
      >
        <div className="mb-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Predchádzajúci mesiac"
            className="btn-ghost"
          >
            ‹
          </button>
          <h2 className="font-display text-lg font-bold">
            {MONTHS_SK[cursor.month]} {cursor.year}
          </h2>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Nasledujúci mesiac"
            className="btn-ghost"
          >
            ›
          </button>
        </div>

        <div className="grid grid-cols-7 text-center text-xs font-bold" style={{ color: "var(--muted)" }}>
          {WEEKDAYS_SK.map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-y-1 text-center">
          {weeks.flat().map((iso, i) => {
            if (!iso) return <div key={`e${i}`} />;
            const day = fromISODate(iso).getDate();
            const hasMeal = plansByDate.has(iso);
            const isToday = iso === today;
            const isSelected = iso === selected;
            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelected(iso)}
                className={`relative mx-auto flex h-11 w-11 flex-col items-center justify-center rounded-full text-sm font-semibold transition-all ${
                  isSelected
                    ? "bg-terra-500 text-white shadow-sm"
                    : isToday
                      ? "bg-terra-100 text-terra-700 dark:bg-terra-900/40 dark:text-terra-300"
                      : "hover:bg-black/5 dark:hover:bg-white/10"
                }`}
              >
                {day}
                {hasMeal && (
                  <span
                    className={`absolute bottom-1.5 h-1.5 w-1.5 rounded-full ${
                      isSelected ? "bg-white" : "bg-sage-500"
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Detail vybraného dňa */}
      <div className="mt-4 animate-fade-in" key={selected}>
        <h3 className="mb-2 px-1 text-sm font-bold uppercase tracking-wide" style={{ color: "var(--muted)" }}>
          {formatDateSK(selected)}
        </h3>

        {selectedPlans.length === 0 ? (
          <div className="card p-5 text-center text-sm" style={{ color: "var(--muted)" }}>
            Žiadne naplánované jedlo.{" "}
            <Link href="/recepty/novy" className="font-bold text-terra-500 underline-offset-2 hover:underline">
              Pridať recept
            </Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {selectedPlans.map((plan) => (
              <li key={plan.id} className="card animate-slide-up p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Link
                      href={`/recepty/${plan.recipe.id}`}
                      className="font-display text-lg font-bold text-terra-600 underline-offset-2 hover:underline dark:text-terra-300"
                    >
                      {plan.recipe.title}
                    </Link>
                    <p className="text-sm" style={{ color: "var(--muted)" }}>
                      {plan.servings} porcií
                      {plan.recipe.sourceType === "tiktok" && " · 🎬 TikTok"}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {plan.recipe.sourceUrl && (
                    <a
                      href={plan.recipe.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-ghost text-terra-500"
                    >
                      {plan.recipe.sourceType === "tiktok" ? "Pozrieť video" : "Otvoriť zdroj"} ↗
                    </a>
                  )}
                  <label className="btn-ghost relative cursor-pointer">
                    Zmeniť dátum
                    <input
                      type="date"
                      className="absolute inset-0 cursor-pointer opacity-0"
                      defaultValue={plan.date}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v && v !== plan.date) {
                          startTransition(() => updateMealPlanDate(plan.id, v));
                          setSelected(v);
                        }
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      if (confirm(`Zrušiť "${plan.recipe.title}" na tento deň?`)) {
                        startTransition(() => deleteMealPlan(plan.id));
                      }
                    }}
                    className="btn-ghost text-terra-600"
                  >
                    Zrušiť
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
