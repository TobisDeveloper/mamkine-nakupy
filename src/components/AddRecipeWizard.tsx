"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { RecipeDraft, DraftIngredient } from "@/lib/recipeParser";
import { parseRecipeAction, createRecipeAction } from "@/lib/actions/recipe";
import { formatDateSK } from "@/lib/dates";

type Step2State = {
  draft: RecipeDraft;
  suggestedServings: number;
  suggestedDate: string;
};

export default function AddRecipeWizard() {
  const router = useRouter();
  const [input, setInput] = useState("");
  const [step, setStep] = useState<1 | 2>(1);
  const [state, setState] = useState<Step2State | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Krok 2 – editovateľné polia
  const [title, setTitle] = useState("");
  const [servings, setServings] = useState(4);
  const [date, setDate] = useState("");
  const [ingredients, setIngredients] = useState<DraftIngredient[]>([]);
  const [instructions, setInstructions] = useState("");

  function handleParse() {
    setError(null);
    startTransition(async () => {
      try {
        const res = await parseRecipeAction(input);
        setState(res);
        setTitle(res.draft.title);
        setServings(res.suggestedServings);
        setDate(res.suggestedDate);
        setIngredients(
          res.draft.ingredients.length > 0
            ? res.draft.ingredients
            : [{ name: "", quantity: null, unit: null }]
        );
        setInstructions(res.draft.instructions);
        setStep(2);
      } catch {
        setError("Spracovanie vstupu zlyhalo. Skús to znova.");
      }
    });
  }

  function handleSave() {
    if (!state) return;
    setError(null);
    const cleanIngredients = ingredients.filter((i) => i.name.trim());
    if (!title.trim()) {
      setError("Doplň názov receptu.");
      return;
    }
    if (cleanIngredients.length === 0) {
      setError("Pridaj aspoň jednu surovinu.");
      return;
    }
    startTransition(async () => {
      try {
        await createRecipeAction({
          title: title.trim(),
          sourceUrl: state.draft.sourceUrl,
          sourceType: state.draft.sourceType,
          sourceText: state.draft.sourceText,
          servings,
          recipeServings: state.draft.servings,
          ingredients: cleanIngredients.map((i) => ({
            name: i.name.trim(),
            quantity: i.quantity,
            unit: i.unit?.trim() || null,
          })),
          instructions,
          date,
        });
        router.push("/");
        router.refresh();
      } catch {
        setError("Uloženie zlyhalo. Skontroluj polia a skús znova.");
      }
    });
  }

  function updateIngredient(index: number, patch: Partial<DraftIngredient>) {
    setIngredients((list) => list.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  }

  if (step === 1) {
    return (
      <div className="card animate-slide-up p-5">
        <label htmlFor="recipe-input" className="label">
          Text receptu, link na stránku alebo TikTok video
        </label>
        <textarea
          id="recipe-input"
          rows={8}
          className="input resize-y"
          placeholder={
            "Vlož text receptu…\n\nalebo link:\nhttps://www.example.com/recept/palacinky\nhttps://www.tiktok.com/@niekto/video/123…"
          }
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <p className="mt-2 text-xs" style={{ color: "var(--muted)" }}>
          Z webových stránok načítame štruktúrovaný recept (schema.org), z TikToku popis
          videa. Všetko si pred uložením skontroluješ.
        </p>
        {error && (
          <p className="mt-3 animate-fade-in rounded-xl bg-terra-50 px-3 py-2 text-sm font-semibold text-terra-700 dark:bg-terra-900/30 dark:text-terra-300">
            {error}
          </p>
        )}
        <button
          type="button"
          onClick={handleParse}
          disabled={isPending || !input.trim()}
          className="btn-primary mt-4 w-full"
        >
          {isPending ? "Spracúvam…" : "Pokračovať"}
        </button>
      </div>
    );
  }

  return (
    <div className="animate-slide-up space-y-4">
      {state?.draft.note && (
        <p className="rounded-xl bg-sage-50 px-4 py-3 text-sm font-semibold text-sage-700 dark:bg-sage-900/30 dark:text-sage-300">
          {state.draft.note}
        </p>
      )}

      <div className="card space-y-4 p-5">
        <div>
          <label htmlFor="title" className="label">
            Názov receptu
          </label>
          <input
            id="title"
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        {state?.draft.sourceUrl && (
          <p className="truncate text-sm" style={{ color: "var(--muted)" }}>
            Zdroj:{" "}
            <a
              href={state.draft.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-terra-500 underline-offset-2 hover:underline"
            >
              {state.draft.sourceUrl}
            </a>
          </p>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="servings" className="label">
              Počet porcií
            </label>
            <input
              id="servings"
              type="number"
              min={1}
              max={50}
              className="input"
              value={servings}
              onChange={(e) => setServings(Math.max(1, Number(e.target.value) || 1))}
            />
          </div>
          <div>
            <label htmlFor="date" className="label">
              Deň v kalendári
            </label>
            <input
              id="date"
              type="date"
              className="input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
        </div>
        <p className="-mt-2 text-xs" style={{ color: "var(--muted)" }}>
          Navrhli sme najbližší voľný deň – {date ? formatDateSK(date) : ""}. Môžeš ho zmeniť.
        </p>
      </div>

      <div className="card p-5">
        <h3 className="label">Suroviny</h3>
        <ul className="space-y-2">
          {ingredients.map((ing, i) => (
            <li key={i} className="flex items-center gap-2">
              <input
                aria-label="Množstvo"
                type="number"
                step="any"
                min={0}
                placeholder="1"
                className="input w-20 px-2 text-center"
                value={ing.quantity ?? ""}
                onChange={(e) =>
                  updateIngredient(i, {
                    quantity: e.target.value === "" ? null : Number(e.target.value),
                  })
                }
              />
              <input
                aria-label="Jednotka"
                placeholder="ks"
                className="input w-20 px-2 text-center"
                value={ing.unit ?? ""}
                onChange={(e) => updateIngredient(i, { unit: e.target.value || null })}
              />
              <input
                aria-label="Názov suroviny"
                placeholder="múka"
                className="input flex-1"
                value={ing.name}
                onChange={(e) => updateIngredient(i, { name: e.target.value })}
              />
              <button
                type="button"
                aria-label="Odstrániť surovinu"
                className="btn-ghost px-2 text-lg text-terra-500"
                onClick={() => setIngredients((l) => l.filter((_, j) => j !== i))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="btn-ghost mt-3 text-sage-600 dark:text-sage-300"
          onClick={() =>
            setIngredients((l) => [...l, { name: "", quantity: null, unit: null }])
          }
        >
          + Pridať surovinu
        </button>
      </div>

      <div className="card p-5">
        <label htmlFor="instructions" className="label">
          Postup
        </label>
        <textarea
          id="instructions"
          rows={6}
          className="input resize-y"
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
        />
      </div>

      {error && (
        <p className="animate-fade-in rounded-xl bg-terra-50 px-3 py-2 text-sm font-semibold text-terra-700 dark:bg-terra-900/30 dark:text-terra-300">
          {error}
        </p>
      )}

      <div className="flex gap-3">
        <button type="button" onClick={() => setStep(1)} className="btn-secondary flex-1">
          Späť
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={isPending}
          className="btn-primary flex-[2]"
        >
          {isPending ? "Ukladám…" : "Uložiť a naplánovať"}
        </button>
      </div>
      <p className="text-center text-xs" style={{ color: "var(--muted)" }}>
        Suroviny sa po uložení automaticky pridajú do nákupného zoznamu.
      </p>
    </div>
  );
}
