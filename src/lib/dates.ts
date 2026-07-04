/** Pomôcky na prácu s dátumami – všetko v lokálnom čase, formát YYYY-MM-DD. */

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function fromISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function addDays(iso: string, days: number): string {
  const d = fromISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export const MONTHS_SK = [
  "Január", "Február", "Marec", "Apríl", "Máj", "Jún",
  "Júl", "August", "September", "Október", "November", "December",
];

export const WEEKDAYS_SK = ["Po", "Ut", "St", "Št", "Pi", "So", "Ne"];

export function formatDateSK(iso: string): string {
  const d = fromISODate(iso);
  return `${d.getDate()}. ${MONTHS_SK[d.getMonth()].toLowerCase()} ${d.getFullYear()}`;
}
