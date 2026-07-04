"use client";

import { useMemo, useState, useTransition } from "react";
import {
  confirmPurchaseAction,
  markAllBoughtAction,
  addManualItemAction,
  deleteShoppingItemAction,
} from "@/lib/actions/shopping";

const STORE_LABELS: Record<string, string> = { LIDL: "Lidl", KAUFLAND: "Kaufland", TESCO: "Tesco" };

export type QuoteDTO = { store: string; price: number; updatedAt: string };

export type ItemDTO = {
  id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  quotes: QuoteDTO[]; // zoradené od najlacnejšej
};

export type BoughtDTO = {
  id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  store: string | null;
  price: number | null;
  boughtAt: string | null;
};

function formatQty(q: number | null, unit: string | null) {
  if (q === null) return unit ?? "";
  const num = Number.isInteger(q) ? String(q) : q.toFixed(2).replace(/\.?0+$/, "");
  return unit ? `${num} ${unit}` : `${num}×`;
}

function formatUpdated(iso: string) {
  return new Date(iso).toLocaleDateString("sk-SK", { day: "numeric", month: "numeric" });
}

export default function ShoppingList({ items, bought }: { items: ItemDTO[]; bought: BoughtDTO[] }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<string | null>(null);
  const [showBought, setShowBought] = useState(false);
  const [newItem, setNewItem] = useState("");
  const [isPending, startTransition] = useTransition();

  const allSelected = items.length > 0 && items.every((i) => selected.has(i.id));
  const selectedCount = useMemo(
    () => items.filter((i) => selected.has(i.id)).length,
    [items, selected]
  );

  function toggle(id: string) {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(items.map((i) => i.id)));
  }

  function confirmSelected() {
    const ids = items.filter((i) => selected.has(i.id)).map((i) => i.id);
    if (ids.length === 0) return;
    startTransition(async () => {
      await confirmPurchaseAction(ids);
      setSelected(new Set());
    });
  }

  function addManual() {
    const name = newItem.trim();
    if (!name) return;
    startTransition(async () => {
      await addManualItemAction(name, null, null);
      setNewItem("");
    });
  }

  return (
    <div className="space-y-4">
      {/* Rýchle pridanie položky */}
      <div className="flex gap-2">
        <input
          aria-label="Pridať položku"
          className="input flex-1"
          placeholder="Pridať položku (napr. mlieko)…"
          value={newItem}
          onChange={(e) => setNewItem(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addManual()}
        />
        <button
          type="button"
          onClick={addManual}
          disabled={isPending || !newItem.trim()}
          className="btn-secondary px-4"
          aria-label="Pridať"
        >
          +
        </button>
      </div>

      {items.length === 0 ? (
        <div className="card p-8 text-center" style={{ color: "var(--muted)" }}>
          <p className="mb-1 text-3xl">🛒</p>
          <p className="text-sm">Nákupný zoznam je prázdny. Pridaj recept alebo položku ručne.</p>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between px-1">
            <button type="button" onClick={toggleAll} className="btn-ghost text-terra-500">
              {allSelected ? "Zrušiť výber" : "Vybrať všetko"}
            </button>
            <span className="text-sm font-semibold" style={{ color: "var(--muted)" }}>
              {selectedCount} / {items.length} vybraných
            </span>
          </div>

          <ul className="space-y-2">
            {items.map((item) => {
              const cheapest = item.quotes[0] ?? null;
              const isOpen = expanded === item.id;
              return (
                <li key={item.id} className="card overflow-hidden">
                  <div className="flex items-center gap-3 p-3.5">
                    <input
                      type="checkbox"
                      className="checkbox"
                      aria-label={`Vybrať ${item.name}`}
                      checked={selected.has(item.id)}
                      onChange={() => toggle(item.id)}
                    />
                    <button
                      type="button"
                      className="flex flex-1 items-center justify-between gap-2 text-left"
                      onClick={() => setExpanded(isOpen ? null : item.id)}
                      aria-expanded={isOpen}
                    >
                      <span>
                        <span className="font-semibold capitalize">{item.name}</span>
                        {formatQty(item.quantity, item.unit) && (
                          <span className="ml-2 text-sm" style={{ color: "var(--muted)" }}>
                            {formatQty(item.quantity, item.unit)}
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 text-right">
                        {cheapest ? (
                          <>
                            <span className="block text-sm font-bold text-sage-600 dark:text-sage-300">
                              {cheapest.price.toFixed(2)} €
                            </span>
                            <span className="block text-xs" style={{ color: "var(--muted)" }}>
                              {STORE_LABELS[cheapest.store]}
                            </span>
                          </>
                        ) : (
                          <span className="text-xs" style={{ color: "var(--muted)" }}>
                            bez ceny
                          </span>
                        )}
                      </span>
                    </button>
                  </div>

                  {isOpen && (
                    <div
                      className="animate-fade-in border-t px-4 py-3"
                      style={{ borderColor: "var(--border)", backgroundColor: "var(--bg)" }}
                    >
                      {item.quotes.length === 0 ? (
                        <p className="text-sm" style={{ color: "var(--muted)" }}>
                          Pre túto surovinu zatiaľ nemáme ceny. Admin ich vie doplniť
                          v Nastavenia → Cenník obchodov.
                        </p>
                      ) : (
                        <ul className="space-y-1.5">
                          {item.quotes.map((q, i) => (
                            <li key={q.store} className="flex items-center justify-between text-sm">
                              <span className={i === 0 ? "font-bold text-sage-600 dark:text-sage-300" : ""}>
                                {i === 0 && "★ "}
                                {STORE_LABELS[q.store]}
                              </span>
                              <span>
                                <span className="font-bold">{q.price.toFixed(2)} €</span>{" "}
                                <span className="text-xs" style={{ color: "var(--muted)" }}>
                                  k {formatUpdated(q.updatedAt)}
                                </span>
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                      <button
                        type="button"
                        className="btn-ghost mt-2 text-terra-500"
                        onClick={() => startTransition(() => deleteShoppingItemAction(item.id))}
                      >
                        Odstrániť zo zoznamu
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="sticky bottom-20 space-y-2 pt-1">
            <button
              type="button"
              onClick={confirmSelected}
              disabled={isPending || selectedCount === 0}
              className="btn-primary w-full shadow-card"
            >
              {isPending
                ? "Ukladám…"
                : `Potvrdiť nákup${selectedCount > 0 ? ` (${selectedCount})` : ""}`}
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => {
                if (confirm("Označiť všetky položky ako kúpené?")) {
                  startTransition(() => markAllBoughtAction());
                }
              }}
              className="btn-secondary w-full"
            >
              Označiť všetko ako kúpené
            </button>
          </div>
        </>
      )}

      {/* Kúpené položky */}
      {bought.length > 0 && (
        <section className="pt-2">
          <button
            type="button"
            className="btn-ghost w-full justify-between"
            onClick={() => setShowBought((v) => !v)}
            aria-expanded={showBought}
          >
            <span>Kúpené ({bought.length})</span>
            <span>{showBought ? "▾" : "▸"}</span>
          </button>
          {showBought && (
            <ul className="mt-2 space-y-1.5">
              {bought.map((b) => (
                <li
                  key={b.id}
                  className="flex items-center justify-between rounded-xl px-3 py-2 text-sm"
                  style={{ color: "var(--muted)" }}
                >
                  <span className="capitalize line-through">
                    {b.name}
                    {formatQty(b.quantity, b.unit) && ` · ${formatQty(b.quantity, b.unit)}`}
                  </span>
                  <span className="text-xs">
                    {b.store ? STORE_LABELS[b.store] : ""}
                    {b.price !== null ? ` ${b.price.toFixed(2)} €` : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
