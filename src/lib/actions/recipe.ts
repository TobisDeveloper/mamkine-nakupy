"use server";

import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseRecipeInput, type RecipeDraft } from "@/lib/recipeParser";
import { addIngredientsToShoppingList } from "@/lib/shoppingList";
import { addDays, fromISODate, todayISO, toISODate } from "@/lib/dates";

async function requireUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user) throw new Error("Neprihlásený používateľ");
  return session.user;
}

/**
 * Krok 1: spracuje vstup (text / link / TikTok link) a vráti návrh receptu
 * spolu s navrhnutým počtom porcií a dátumom v kalendári.
 */
export async function parseRecipeAction(input: string): Promise<{
  draft: RecipeDraft;
  suggestedServings: number;
  suggestedDate: string;
}> {
  const user = await requireUser();
  const trimmed = input.trim();
  if (!trimmed) throw new Error("Prázdny vstup");

  const draft = await parseRecipeInput(trimmed);

  const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
  const suggestedServings = draft.servings ?? dbUser?.familySize ?? 4;

  return {
    draft,
    suggestedServings,
    suggestedDate: await suggestFreeDate(),
  };
}

/** Najbližší voľný deň v kalendári (odo dneška, max +60 dní). */
async function suggestFreeDate(): Promise<string> {
  const start = todayISO();
  const plans = await prisma.mealPlan.findMany({
    where: { date: { gte: fromISODate(start) } },
    select: { date: true },
  });
  const taken = new Set(plans.map((p) => toISODate(p.date)));
  let day = start;
  for (let i = 0; i < 60; i++) {
    if (!taken.has(day)) return day;
    day = addDays(day, 1);
  }
  return start;
}

const ingredientSchema = z.object({
  name: z.string().trim().min(1).max(120),
  quantity: z.number().positive().nullable(),
  unit: z.string().trim().max(30).nullable(),
});

const createRecipeSchema = z.object({
  title: z.string().trim().min(1, "Chýba názov").max(150),
  sourceUrl: z.string().trim().url().nullable().or(z.literal("").transform(() => null)),
  sourceType: z.enum(["text", "link", "tiktok"]),
  sourceText: z.string().max(20_000).nullable(),
  servings: z.number().int().min(1).max(50),
  recipeServings: z.number().int().min(1).max(50).nullable(),
  ingredients: z.array(ingredientSchema).min(1, "Pridaj aspoň jednu surovinu"),
  instructions: z.string().max(20_000),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Neplatný dátum"),
});

export type CreateRecipeInput = z.infer<typeof createRecipeSchema>;

/**
 * Krok 2: uloží recept, naplánuje ho v kalendári a suroviny pridá do
 * nákupného zoznamu (duplicity sa zlúčia, množstvá sčítajú).
 */
export async function createRecipeAction(raw: CreateRecipeInput) {
  const user = await requireUser();
  const data = createRecipeSchema.parse(raw);

  const recipe = await prisma.recipe.create({
    data: {
      title: data.title,
      sourceUrl: data.sourceUrl,
      sourceType: data.sourceType,
      sourceText: data.sourceText,
      servings: data.recipeServings ?? data.servings,
      instructions: data.instructions,
      createdBy: user.id,
      ingredients: {
        create: data.ingredients.map((i) => ({
          name: i.name,
          quantity: i.quantity,
          unit: i.unit,
        })),
      },
    },
  });

  await prisma.mealPlan.create({
    data: {
      recipeId: recipe.id,
      date: fromISODate(data.date),
      servings: data.servings,
      confirmedByUser: true,
    },
  });

  // Množstvá prepočítame podľa zvoleného počtu porcií oproti receptu.
  const base = data.recipeServings ?? data.servings;
  const scale = base > 0 ? data.servings / base : 1;
  await addIngredientsToShoppingList(data.ingredients, recipe.id, scale);

  revalidatePath("/");
  revalidatePath("/nakup");
  revalidatePath("/recepty");
  return { id: recipe.id };
}

export async function deleteRecipeAction(id: string) {
  await requireUser();
  await prisma.recipe.delete({ where: { id } });
  revalidatePath("/recepty");
  revalidatePath("/");
}

/** Naplánuje existujúci recept na ďalší voľný deň (alebo zadaný dátum). */
export async function planRecipeAgainAction(recipeId: string, dateISO?: string) {
  await requireUser();
  const recipe = await prisma.recipe.findUniqueOrThrow({
    where: { id: recipeId },
    include: { ingredients: true },
  });
  const date = dateISO ?? (await suggestFreeDate());
  await prisma.mealPlan.create({
    data: {
      recipeId,
      date: fromISODate(date),
      servings: recipe.servings,
      confirmedByUser: true,
    },
  });
  await addIngredientsToShoppingList(
    recipe.ingredients.map((i) => ({ name: i.name, quantity: i.quantity, unit: i.unit })),
    recipeId
  );
  revalidatePath("/");
  revalidatePath("/nakup");
  return { date };
}
