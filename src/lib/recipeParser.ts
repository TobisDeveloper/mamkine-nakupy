/**
 * Parsovanie receptov z textu, webového linku (JSON-LD schema.org/Recipe)
 * a TikTok linku (oEmbed metadáta).
 *
 * Výstupom je vždy "draft" – návrh, ktorý používateľ pred uložením
 * skontroluje a doplní vo formulári.
 */

export type DraftIngredient = { name: string; quantity: number | null; unit: string | null };

export type RecipeDraft = {
  title: string;
  sourceUrl: string | null;
  sourceType: "text" | "link" | "tiktok";
  sourceText: string | null;
  servings: number | null;
  ingredients: DraftIngredient[];
  instructions: string;
  /** true, keď sa automatická extrakcia nepodarila a treba doplniť ručne */
  needsManualInput: boolean;
  note: string | null;
};

const URL_RE = /^https?:\/\/\S+$/i;
const TIKTOK_RE = /(^|\.)tiktok\.com\//i;

export function detectInputType(input: string): "text" | "link" | "tiktok" {
  const trimmed = input.trim();
  if (!URL_RE.test(trimmed)) return "text";
  return TIKTOK_RE.test(trimmed) ? "tiktok" : "link";
}

/* ---------- Parsovanie riadku suroviny ---------- */

const UNITS = [
  "kg", "g", "dkg", "mg", "l", "dl", "ml", "cl",
  "ks", "kus", "kusy", "kusov",
  "pl", "čl", "kl", "lyžica", "lyžice", "lyžičky", "lyžička", "lyžíc",
  "šálka", "šálky", "hrnček", "hrnčeky", "hrsť",
  "balenie", "balíček", "bal", "konzerva", "plechovka",
  "strúčik", "strúčiky", "strúčikov", "vetvička", "štipka",
  "cup", "cups", "tbsp", "tsp", "oz", "lb",
];
const UNIT_RE = new RegExp(`^(${UNITS.join("|")})\\.?$`, "i");

function parseQuantity(token: string): number | null {
  token = token.replace(",", ".");
  // zlomky: 1/2, ½
  const frac: Record<string, number> = { "½": 0.5, "⅓": 1 / 3, "¼": 0.25, "¾": 0.75, "⅔": 2 / 3 };
  if (frac[token] !== undefined) return frac[token];
  const m = token.match(/^(\d+)\/(\d+)$/);
  if (m) return Number(m[1]) / Number(m[2]);
  const range = token.match(/^(\d+(?:\.\d+)?)-\d+(?:\.\d+)?$/);
  if (range) return Number(range[1]);
  const n = Number(token);
  return Number.isFinite(n) && token !== "" ? n : null;
}

/** "200 g hladkej múky" → { quantity: 200, unit: "g", name: "hladkej múky" } */
export function parseIngredientLine(line: string): DraftIngredient | null {
  const cleaned = line
    .replace(/^[\s•*\-–—·▪✓✔☐]+/, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned || cleaned.length > 120) return null;

  const tokens = cleaned.split(" ");
  let quantity: number | null = null;
  let unit: string | null = null;
  let rest = tokens;

  const q = parseQuantity(tokens[0] ?? "");
  if (q !== null) {
    quantity = q;
    rest = tokens.slice(1);
    if (rest[0] && UNIT_RE.test(rest[0])) {
      unit = rest[0].replace(/\.$/, "").toLowerCase();
      rest = rest.slice(1);
    }
  } else {
    // formát "200g múky"
    const m = tokens[0]?.match(/^(\d+(?:[.,]\d+)?)([a-zžščťáíéäôúýčľňď]+)$/i);
    if (m && UNIT_RE.test(m[2])) {
      quantity = parseQuantity(m[1]);
      unit = m[2].toLowerCase();
      rest = tokens.slice(1);
    }
  }

  const name = rest.join(" ").replace(/^na\s+/i, "").trim();
  if (!name) return null;
  return { name, quantity, unit };
}

/* ---------- Parsovanie voľného textu ---------- */

const ING_HEADER_RE = /^(suroviny|ingrediencie|ingredience|budeme potrebovať|potrebujeme|ingredients?)\b[:\s]*/i;
const INSTR_HEADER_RE = /^(postup|príprava|priprava|recept|ako na to|instructions?|directions?|method)\b[:\s]*/i;
const SERVINGS_RE = /(?:pre|na)?\s*(\d+)\s*(?:porci[íieá]|osôb|osoby|ľudí|servings?|portions?)/i;

export function parseTextRecipe(text: string): RecipeDraft {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const nonEmpty = lines.filter(Boolean);

  let title = nonEmpty[0] && nonEmpty[0].length <= 80 && !ING_HEADER_RE.test(nonEmpty[0])
    ? nonEmpty[0]
    : "";

  let servings: number | null = null;
  const servingsMatch = text.match(SERVINGS_RE);
  if (servingsMatch) servings = Number(servingsMatch[1]);

  // Rozdelenie podľa hlavičiek "Suroviny" / "Postup"
  let section: "intro" | "ingredients" | "instructions" = "intro";
  const ingLines: string[] = [];
  const instrLines: string[] = [];

  for (const line of lines) {
    if (!line) continue;
    if (ING_HEADER_RE.test(line)) {
      section = "ingredients";
      continue;
    }
    if (INSTR_HEADER_RE.test(line)) {
      section = "instructions";
      continue;
    }
    if (section === "ingredients") ingLines.push(line);
    if (section === "instructions") instrLines.push(line);
  }

  // Bez hlavičiek: skús heuristiku – riadky začínajúce číslom/odrážkou sú suroviny
  if (ingLines.length === 0 && instrLines.length === 0) {
    for (const line of nonEmpty.slice(title ? 1 : 0)) {
      if (/^[\s•*\-–—·]?\s*\d/.test(line) && line.length < 80) ingLines.push(line);
      else instrLines.push(line);
    }
  }

  const ingredients = ingLines
    .map(parseIngredientLine)
    .filter((i): i is DraftIngredient => i !== null);

  return {
    title: title || "Nový recept",
    sourceUrl: null,
    sourceType: "text",
    sourceText: text,
    servings,
    ingredients,
    instructions: instrLines.join("\n"),
    needsManualInput: ingredients.length === 0,
    note: ingredients.length === 0 ? "Suroviny sa nepodarilo rozpoznať automaticky – doplň ich ručne." : null,
  };
}

/* ---------- JSON-LD schema.org/Recipe ---------- */

type JsonLdRecipe = {
  "@type"?: string | string[];
  name?: string;
  recipeYield?: string | number | (string | number)[];
  recipeIngredient?: string[];
  ingredients?: string[];
  recipeInstructions?: unknown;
  "@graph"?: unknown[];
};

function findRecipeNode(data: unknown): JsonLdRecipe | null {
  if (!data || typeof data !== "object") return null;
  if (Array.isArray(data)) {
    for (const item of data) {
      const found = findRecipeNode(item);
      if (found) return found;
    }
    return null;
  }
  const obj = data as JsonLdRecipe;
  const type = obj["@type"];
  const types = Array.isArray(type) ? type : type ? [type] : [];
  if (types.some((t) => String(t).toLowerCase() === "recipe")) return obj;
  if (obj["@graph"]) return findRecipeNode(obj["@graph"]);
  return null;
}

function instructionsToText(instr: unknown): string {
  if (!instr) return "";
  if (typeof instr === "string") return instr;
  if (Array.isArray(instr)) {
    return instr
      .map((step, i) => {
        if (typeof step === "string") return `${i + 1}. ${step}`;
        if (step && typeof step === "object") {
          const s = step as { text?: string; name?: string; itemListElement?: unknown };
          if (s.itemListElement) return instructionsToText(s.itemListElement);
          return `${i + 1}. ${s.text ?? s.name ?? ""}`;
        }
        return "";
      })
      .filter(Boolean)
      .join("\n");
  }
  return "";
}

function parseYield(y: JsonLdRecipe["recipeYield"]): number | null {
  const first = Array.isArray(y) ? y[0] : y;
  if (first === undefined || first === null) return null;
  const m = String(first).match(/\d+/);
  return m ? Number(m[0]) : null;
}

function decodeHtmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

export async function parseUrlRecipe(url: string): Promise<RecipeDraft> {
  const fallback = (note: string): RecipeDraft => ({
    title: "",
    sourceUrl: url,
    sourceType: "link",
    sourceText: null,
    servings: null,
    ingredients: [],
    instructions: "",
    needsManualInput: true,
    note,
  });

  let html: string;
  try {
    const res = await fetch(url, {
      headers: { "user-agent": "Mozilla/5.0 (compatible; MamkineNakupy/1.0)" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return fallback(`Stránku sa nepodarilo načítať (HTTP ${res.status}). Doplň recept ručne.`);
    html = await res.text();
  } catch {
    return fallback("Stránku sa nepodarilo načítať. Doplň recept ručne.");
  }

  // Vytiahni všetky <script type="application/ld+json"> bloky
  const scripts = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const [, raw] of scripts) {
    try {
      const data = JSON.parse(raw.trim());
      const recipe = findRecipeNode(data);
      if (!recipe) continue;

      const ingredientLines = recipe.recipeIngredient ?? recipe.ingredients ?? [];
      const ingredients = ingredientLines
        .map((l) => parseIngredientLine(decodeHtmlEntities(String(l))))
        .filter((i): i is DraftIngredient => i !== null);

      return {
        title: decodeHtmlEntities(recipe.name ?? ""),
        sourceUrl: url,
        sourceType: "link",
        sourceText: null,
        servings: parseYield(recipeYieldSafe(recipe)),
        ingredients,
        instructions: decodeHtmlEntities(instructionsToText(recipe.recipeInstructions)),
        needsManualInput: ingredients.length === 0,
        note: null,
      };
    } catch {
      continue; // neplatný JSON-LD blok – skús ďalší
    }
  }

  // Fallback: aspoň <title> stránky
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const draft = fallback("Stránka neobsahuje štruktúrovaný recept (schema.org). Doplň suroviny a postup ručne.");
  draft.title = titleMatch ? decodeHtmlEntities(titleMatch[1].trim()).slice(0, 80) : "";
  return draft;
}

function recipeYieldSafe(r: JsonLdRecipe) {
  return r.recipeYield;
}

/* ---------- TikTok (oEmbed) ---------- */

/**
 * Automatická extrakcia obsahu z TikTok videa (audio/obraz) nie je bez
 * ťažkej AI pipeline spoľahlivá. Stiahneme preto aspoň verejné oEmbed
 * metadáta (caption/popis) a skúsime z nich naparsovať suroviny;
 * zvyšok doplní používateľ ručne, s uloženým odkazom na video.
 */
export async function parseTiktokRecipe(url: string): Promise<RecipeDraft> {
  const base: RecipeDraft = {
    title: "",
    sourceUrl: url,
    sourceType: "tiktok",
    sourceText: null,
    servings: null,
    ingredients: [],
    instructions: "",
    needsManualInput: true,
    note: "Z TikToku vieme stiahnuť len popis videa. Skontroluj a doplň suroviny a postup ručne – odkaz na video ostane uložený pri recepte.",
  };

  try {
    const res = await fetch(
      `https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`,
      { signal: AbortSignal.timeout(10_000) }
    );
    if (!res.ok) return base;
    const data = (await res.json()) as { title?: string; author_name?: string };
    const caption = data.title ?? "";
    base.sourceText = caption;

    if (caption) {
      // Skús z caption vytiahnuť suroviny (riadky s množstvami)
      const parsed = parseTextRecipe(caption);
      base.ingredients = parsed.ingredients;
      base.instructions = parsed.instructions;
      base.title =
        caption.split(/[\n.!#]/)[0]?.trim().slice(0, 80) ||
        (data.author_name ? `Recept od ${data.author_name}` : "");
      base.needsManualInput = parsed.ingredients.length === 0;
      if (parsed.ingredients.length > 0) {
        base.note = "Suroviny sú naparsované z popisu videa – skontroluj ich pred uložením.";
      }
    }
  } catch {
    // ostáva manuálny fallback
  }
  return base;
}

/* ---------- Hlavný vstupný bod ---------- */

export async function parseRecipeInput(input: string): Promise<RecipeDraft> {
  const type = detectInputType(input);
  if (type === "tiktok") return parseTiktokRecipe(input.trim());
  if (type === "link") return parseUrlRecipe(input.trim());
  return parseTextRecipe(input);
}
