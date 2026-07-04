import { prisma } from "@/lib/prisma";
import type { DraftIngredient } from "@/lib/recipeParser";

/** Normalizácia názvu suroviny na zlučovanie duplicít a cenové porovnanie. */
export function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Pridá suroviny do nákupného zoznamu. Duplicity (rovnaký normalizovaný
 * názov + jednotka, ešte nekúpené) sa zlúčia a množstvá sa sčítajú.
 */
export async function addIngredientsToShoppingList(
  ingredients: DraftIngredient[],
  recipeId: string,
  scale = 1
) {
  for (const ing of ingredients) {
    const name = normalizeName(ing.name);
    if (!name) continue;
    const quantity = ing.quantity !== null ? ing.quantity * scale : null;
    const unit = ing.unit?.trim().toLowerCase() || null;

    const existing = await prisma.shoppingListItem.findFirst({
      where: { ingredientName: name, unit, isBought: false },
    });

    if (existing) {
      await prisma.shoppingListItem.update({
        where: { id: existing.id },
        data: {
          quantity:
            existing.quantity !== null && quantity !== null
              ? existing.quantity + quantity
              : existing.quantity ?? quantity,
        },
      });
    } else {
      await prisma.shoppingListItem.create({
        data: { ingredientName: name, quantity, unit, addedFromRecipeId: recipeId },
      });
    }
  }
}
