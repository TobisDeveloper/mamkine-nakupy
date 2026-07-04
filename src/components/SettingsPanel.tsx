"use client";

import { useEffect, useState, useTransition } from "react";
import { signOut } from "next-auth/react";
import {
  changePasswordAction,
  setFamilySizeAction,
  createUserAction,
  toggleUserActiveAction,
  deleteUserAction,
} from "@/lib/actions/users";

export type UserDTO = {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
};

type Props = {
  me: { name: string; email: string; role: string; familySize: number };
  users: UserDTO[]; // len pre admina, inak []
};

function Message({ text, ok }: { text: string; ok: boolean }) {
  return (
    <p
      className={`animate-fade-in rounded-xl px-3 py-2 text-sm font-semibold ${
        ok
          ? "bg-sage-50 text-sage-700 dark:bg-sage-900/30 dark:text-sage-300"
          : "bg-terra-50 text-terra-700 dark:bg-terra-900/30 dark:text-terra-300"
      }`}
    >
      {text}
    </p>
  );
}

export default function SettingsPanel({ me, users }: Props) {
  const [isPending, startTransition] = useTransition();

  // Tmavý režim
  const [theme, setTheme] = useState<"light" | "dark">("light");
  useEffect(() => {
    setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
  }, []);
  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    localStorage.setItem("theme", next);
  }

  // Zmena hesla
  const [oldPw, setOldPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [pwMsg, setPwMsg] = useState<{ text: string; ok: boolean } | null>(null);

  // Počet členov rodiny
  const [family, setFamily] = useState(me.familySize);

  // Nový účet (admin)
  const [nName, setNName] = useState("");
  const [nEmail, setNEmail] = useState("");
  const [nPw, setNPw] = useState("");
  const [userMsg, setUserMsg] = useState<{ text: string; ok: boolean } | null>(null);

  return (
    <div className="space-y-4">
      {/* Profil */}
      <section className="card p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-display text-lg font-bold">{me.name}</p>
            <p className="text-sm" style={{ color: "var(--muted)" }}>
              {me.email} · {me.role === "admin" ? "admin" : "člen rodiny"}
            </p>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="btn-secondary px-3 py-2"
            aria-label="Prepnúť tmavý režim"
          >
            {theme === "dark" ? "🌙" : "☀️"}
          </button>
        </div>
      </section>

      {/* Počet členov rodiny */}
      <section className="card p-5">
        <h2 className="label">Počet členov rodiny</h2>
        <p className="mb-3 text-sm" style={{ color: "var(--muted)" }}>
          Použije sa ako predvolený počet porcií pri pridávaní receptu.
        </p>
        <div className="flex items-center gap-4">
          <button
            type="button"
            className="btn-secondary h-11 w-11 p-0 text-xl"
            aria-label="Menej"
            onClick={() => {
              const v = Math.max(1, family - 1);
              setFamily(v);
              startTransition(() => setFamilySizeAction(v));
            }}
          >
            −
          </button>
          <span className="min-w-8 text-center font-display text-2xl font-bold">{family}</span>
          <button
            type="button"
            className="btn-secondary h-11 w-11 p-0 text-xl"
            aria-label="Viac"
            onClick={() => {
              const v = Math.min(20, family + 1);
              setFamily(v);
              startTransition(() => setFamilySizeAction(v));
            }}
          >
            +
          </button>
        </div>
      </section>

      {/* Zmena hesla */}
      <section className="card space-y-3 p-5">
        <h2 className="label">Zmena hesla</h2>
        <input
          type="password"
          autoComplete="current-password"
          placeholder="Staré heslo"
          className="input"
          value={oldPw}
          onChange={(e) => setOldPw(e.target.value)}
        />
        <input
          type="password"
          autoComplete="new-password"
          placeholder="Nové heslo (min. 8 znakov)"
          className="input"
          value={newPw}
          onChange={(e) => setNewPw(e.target.value)}
        />
        {pwMsg && <Message {...pwMsg} />}
        <button
          type="button"
          disabled={isPending || !oldPw || !newPw}
          className="btn-primary w-full"
          onClick={() =>
            startTransition(async () => {
              const res = await changePasswordAction(oldPw, newPw);
              if (res.ok) {
                setPwMsg({ text: "Heslo zmenené ✓", ok: true });
                setOldPw("");
                setNewPw("");
              } else {
                setPwMsg({ text: res.error, ok: false });
              }
            })
          }
        >
          Zmeniť heslo
        </button>
      </section>

      {/* Admin – správa účtov */}
      {me.role === "admin" && (
        <>
          <section className="card space-y-3 p-5">
            <h2 className="label">Nový účet (len admin)</h2>
            <input
              placeholder="Meno"
              className="input"
              value={nName}
              onChange={(e) => setNName(e.target.value)}
            />
            <input
              type="email"
              placeholder="Email"
              className="input"
              value={nEmail}
              onChange={(e) => setNEmail(e.target.value)}
            />
            <input
              type="text"
              placeholder="Dočasné heslo (min. 8 znakov)"
              className="input"
              value={nPw}
              onChange={(e) => setNPw(e.target.value)}
            />
            {userMsg && <Message {...userMsg} />}
            <button
              type="button"
              disabled={isPending}
              className="btn-primary w-full"
              onClick={() =>
                startTransition(async () => {
                  const res = await createUserAction({ name: nName, email: nEmail, password: nPw });
                  if (res.ok) {
                    setUserMsg({ text: `Účet ${nEmail} vytvorený ✓ Pošli heslo bezpečným kanálom.`, ok: true });
                    setNName("");
                    setNEmail("");
                    setNPw("");
                  } else {
                    setUserMsg({ text: res.error, ok: false });
                  }
                })
              }
            >
              Vytvoriť účet
            </button>
          </section>

          {users.length > 0 && (
            <section className="card p-5">
              <h2 className="label">Účty</h2>
              <ul className="divide-y" style={{ borderColor: "var(--border)" }}>
                {users.map((u) => (
                  <li key={u.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <p className={`truncate font-semibold ${u.isActive ? "" : "line-through opacity-60"}`}>
                        {u.name}
                        {u.role === "admin" && " 👑"}
                      </p>
                      <p className="truncate text-xs" style={{ color: "var(--muted)" }}>
                        {u.email}
                      </p>
                    </div>
                    {u.email !== me.email && (
                      <div className="flex shrink-0 gap-1">
                        <button
                          type="button"
                          disabled={isPending}
                          className="btn-ghost"
                          onClick={() => startTransition(() => toggleUserActiveAction(u.id))}
                        >
                          {u.isActive ? "Deaktivovať" : "Aktivovať"}
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          className="btn-ghost text-terra-500"
                          onClick={() => {
                            if (confirm(`Zmazať účet ${u.email}?`)) {
                              startTransition(() => deleteUserAction(u.id));
                            }
                          }}
                        >
                          Zmazať
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <button
        type="button"
        className="btn-secondary w-full text-terra-600"
        onClick={() => signOut({ callbackUrl: "/login" })}
      >
        Odhlásiť sa
      </button>
    </div>
  );
}
