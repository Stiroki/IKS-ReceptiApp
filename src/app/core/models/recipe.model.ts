import { Allergen, RecipeIngredient, RecipeIngredientItem } from './ingredient.model';

export enum PreparationType {
  KUVANJE = 'KUVANJE',
  PECENJE = 'PECENJE',
  PRZENJE = 'PRZENJE',
  DINSTANJE = 'DINSTANJE',
  GRILOVANJE = 'GRILOVANJE',
  POHOVANJE = 'POHOVANJE',
  KUVANJE_NA_PARI = 'KUVANJE_NA_PARI',
  BEZ_TERMICKE_OBRADE = 'BEZ_TERMICKE_OBRADE',
  OSTALO = 'OSTALO'
}

export const PREPARATION_TYPE_LABELS: Record<PreparationType, string> = {
  [PreparationType.KUVANJE]: 'Kuvanje',
  [PreparationType.PECENJE]: 'Pečenje',
  [PreparationType.PRZENJE]: 'Prženje',
  [PreparationType.DINSTANJE]: 'Dinstanje',
  [PreparationType.GRILOVANJE]: 'Grilovanje',
  [PreparationType.POHOVANJE]: 'Pohovanje',
  [PreparationType.KUVANJE_NA_PARI]: 'Kuvanje na pari',
  [PreparationType.BEZ_TERMICKE_OBRADE]: 'Bez termičke obrade',
  [PreparationType.OSTALO]: 'Ostalo'
};

export interface PreparationStep {
  id?: number;
  stepOrder: number;
  stepNumber?: number;
  title: string;
  description: string;
  imageUrls?: string[];
  preparationType: PreparationType | string;
  durationMinutes?: number | null;
}

export interface RecipeOrigin {
  country?: string;
  region?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
}

export interface Recipe {
  id: number;
  title: string;
  story: string;
  mealType: string;
  mealTypes: string[];
  dishType: string;
  dietType: string;
  dietTypes: string[];
  defaultPortions: number;
  servings: number;
  totalDurationMinutes: number;
  totalPrepTimeMinutes: number;
  mainImageUrl: string;
  additionalImages: string[];
  videoUrl?: string;
  country?: string;
  region?: string;
  city?: string;
  originLatitude?: number;
  originLongitude?: number;
  origin?: RecipeOrigin;
  authorId: number;
  authorUsername: string;
  authorRegion: string;
  averageRating: number;
  ratingsCount: number;
  createdAt: string;
  allergens: Allergen[];
  ingredients: RecipeIngredientItem[];
  recipeIngredients: RecipeIngredient[];
  steps: PreparationStep[];
}

export interface RecipeRequest {
  title: string;
  story?: string;
  mealType: string;
  dishType: string;
  dietType: string;
  defaultPortions: number;
  totalDurationMinutes?: number | null;
  mainImageUrl?: string;
  additionalImages?: string[];
  videoUrl?: string;
  country?: string;
  region?: string;
  city?: string;
  originLatitude?: number | null;
  originLongitude?: number | null;
  ingredients: RecipeIngredient[];
  steps: PreparationStep[];
}
