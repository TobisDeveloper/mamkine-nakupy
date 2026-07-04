"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { planRecipeAgainAction, deleteRecipeAction } from "@/lib/actions/recipe";
import { formatDateSK } from "@/lib/dates";

export default function RecipeActions({ recipeId }: { recipeId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [planned, setPlanned] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      <div className="flex gap-3">
        <button
          type="button"
          disabled={isPending}
          className="btn-primary flex-1"
          onClick={() =>
            startTransition(async () => {
              const res = await planRecipeAgainAction(recipeId);
              setPlanned(res.date);
              router.refresh();
            })
          }
        >
          Naplánovať znova
        </button>
        <button
          type="button"
          disabled={isPending}
          className="btn-secondary text-terra-600"
          onClick={() => {
            if (confirm("Naozaj zmazať recept aj s naplánovanými jedlami?")) {
              startTransition(async () => {
                await deleteRecipeAction(recipeId);
                router.push("/recepty");
                router.refresh();
              });
            }
          }}
        >
          Zmazať
        </button>
      </div>
      {planned && (
        <p className="animate-fade-in text-center text-sm font-semibold text-sage-600 dark:text-sage-300">
          Naplánované na {formatDateSK(planned)} a suroviny pridané do nákupu ✓
        </p>
      )}
    </div>
  );
}
