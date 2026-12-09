export interface IngredientCategory {
  id: number;
  name: string;
}

export interface Allergen {
  id: number;
  name: string;
}

export type IngredientType = 'GENERIC' | 'BRANDED';

export interface Ingredient {
  id: number;
  name: string;
  category: IngredientCategory;
  defaultUnit: string;
  type?: IngredientType;
  brand?: string;
  isBranded?: boolean;
  brandName?: string;
  allergens: Allergen[];
}

export interface RecipeIngredient {
  id?: number;
  ingredientId: number;
  ingredientName?: string;
  categoryName?: string;
  ingredientType?: IngredientType;
  brandName?: string;
  allergens?: string[];
  quantity?: number | null;
  unit: string;
}

export interface RecipeIngredientItem {
  ingredient: Ingredient;
  amount?: number;
  unit: string;
}
