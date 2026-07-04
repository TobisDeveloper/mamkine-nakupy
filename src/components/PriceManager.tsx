"use client";

import { useState, useTransition } from "react";
import { upsertStorePriceAction, deleteStorePriceAction } from "@/lib/actions/prices";

const STORES = ["LIDL", "KAUFLAND", "TESCO"] as const;
const STORE_LABELS: Record<string, string> = { LIDL: "Lidl", KAUFLAND: "Kaufland", TESCO: "Tesco" };

export type PriceRow = {
  id: string;
  ingredientName: string;
  store: (typeof STORES)[number];
  price: number;
  updatedAt: string; // ISO
};

function formatUpdated(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("sk-SK", { day: "numeric", month: "numeric", year: "numeric" });
}

export default function PriceManager({ prices }: { prices: PriceRow[] }) {
  const [name, setName] = useState("");
  const [store, setStore] = useState<(typeof STORES)[number]>("LIDL");
  const [price, setPrice] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const grouped = new Map<string, PriceRow[]>();
  for (const p of prices) {
    const list = grouped.get(p.ingredientName) ?? [];
    list.push(p);
    grouped.set(p.ingredientName, list);
  }

  function submit() {
    const value = Number(price.replace(",", "."));
    if (!name.trim() || !Number.isFinite(value) || value <= 0) {
      setMessage("Zadaj názov suroviny a platnú cenu.");
      return;
    }
    startTransition(async () => {
      await upsertStorePriceAction({ ingredientName: name, store, price: value });
      setMessage(`Uložené: ${name.trim().toLowerCase()} – ${STORE_LABELS[store]} ${value.toFixed(2)} €`);
      setPrice("");
    });
  }

  return (
    <div className="space-y-4">
      <div className="card space-y-3 p-5">
        <h2 className="label">Zadať / upraviť cenu</h2>
        <input
          aria-label="Názov suroviny"
          className="input"
          placeholder="Surovina (napr. mlieko)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          list="price-ingredients"
        />
        <datalist id="price-ingredients">
          {[...grouped.keys()].map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
        <div className="flex gap-2">
          <select
            aria-label="Obchod"
            className="input flex-1"
            value={store}
            onChange={(e) => setStore(e.target.value as (typeof STORES)[number])}
          >
            {STORES.map((s) => (
              <option key={s} value={s}>
                {STORE_LABELS[s]}
              </option>
            ))}
          </select>
          <div className="relative flex-1">
            <input
              aria-label="Cena v eurách"
              className="input pr-8"
              placeholder="1.29"
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-bold" style={{ color: "var(--muted)" }}>
              €
            </span>
          </div>
        </div>
        <button type="button" onClick={submit} disabled={isPending} className="btn-primary w-full">
          {isPending ? "Ukladám…" : "Uložiť cenu"}
        </button>
        {message && (
          <p className="animate-fade-in text-sm font-semibold text-sage-600 dark:text-sage-300">
            {message}
          </p>
        )}
      </div>

      {grouped.size === 0 ? (
        <p className="px-1 text-sm" style={{ color: "var(--muted)" }}>
          Zatiaľ žiadne ceny. Ceny slúžia ako orientačný cenník pre nákupný zoznam –
          appka z nich vyberá najlacnejší obchod.
        </p>
      ) : (
        <ul className="space-y-3">
          {[...grouped.entries()]
            .sort(([a], [b]) => a.localeCompare(b, "sk"))
            .map(([ingredient, rows]) => (
              <li key={ingredient} className="card p-4">
                <h3 className="mb-2 font-bold capitalize">{ingredient}</h3>
                <ul className="space-y-1.5">
                  {rows
                    .sort((a, b) => a.price - b.price)
                    .map((row, i) => (
                      <li key={row.id} className="flex items-center justify-between gap-2 text-sm">
                        <span className={i === 0 ? "font-bold text-sage-600 dark:text-sage-300" : ""}>
                          {i === 0 && "★ "}
                          {STORE_LABELS[row.store]}
                        </span>
                        <span className="flex items-center gap-2">
                          <span className="font-bold">{row.price.toFixed(2)} €</span>
                          <span className="text-xs" style={{ color: "var(--muted)" }}>
                            {formatUpdated(row.updatedAt)}
                          </span>
                          <button
                            type="button"
                            aria-label={`Zmazať cenu ${STORE_LABELS[row.store]}`}
                            className="btn-ghost px-1.5 text-terra-500"
                            onClick={() => startTransition(() => deleteStorePriceAction(row.id))}
                          >
                            ×
                          </button>
                        </span>
                      </li>
                    ))}
                </ul>
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}
