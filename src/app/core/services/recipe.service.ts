import { inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { BehaviorSubject, Observable, forkJoin, map, tap } from 'rxjs';
import { PreparationStep, Recipe, RecipeOrigin, RecipeRequest } from '../models/recipe.model';
import {
  Allergen,
  Ingredient,
  IngredientCategory,
  IngredientType,
  RecipeIngredient,
  RecipeIngredientItem
} from '../models/ingredient.model';
import { UserService } from './user.service';
import { CatalogItem, CatalogService } from './catalog.service';

export interface PantryRecipeMatch {
  recipe: Recipe;
  missingIngredientsCount: number;
  missingIngredientNames: string[];
  canPrepareImmediately: boolean;
}

type CatalogField = string | { id?: number; name?: string } | null;

interface BackendRecipeIngredientDto {
  id?: number;
  ingredient?: {
    id?: number;
    name?: string;
    category?: IngredientCategory;
    defaultUnit?: string;
    type?: IngredientType;
    isBranded?: boolean;
    branded?: boolean;
    brand?: string;
    brandName?: string;
    allergens?: Allergen[];
  };
  ingredientId?: number;
  ingredientName?: string;
  categoryName?: string;
  ingredientType?: IngredientType;
  brandName?: string;
  allergens?: string[];
  quantity?: number | null;
  amount?: number | null;
  unit?: string;
}

interface BackendRecipeDto {
  id: number;
  title?: string;
  story?: string;
  mealType?: CatalogField;
  mealTypes?: string[];
  dishType?: CatalogField;
  dietType?: CatalogField;
  dietTypes?: string[];
  defaultPortions?: number;
  servings?: number;
  totalDurationMinutes?: number;
  totalPrepTimeMinutes?: number;
  mainImageUrl?: string;
  additionalImages?: string[];
  videoUrl?: string;
  country?: string;
  region?: string;
  city?: string;
  originLatitude?: number;
  originLongitude?: number;
  origin?: RecipeOrigin;
  authorId?: number;
  authorUsername?: string;
  author?: { id?: number; username?: string };
  authorRegion?: string;
  averageRating?: number;
  ratingsCount?: number;
  createdAt?: string;
  allergens?: Allergen[];
  ingredients?: BackendRecipeIngredientDto[];
  steps?: PreparationStep[];
}

interface BackendPantryMatchDto {
  recipe?: BackendRecipeDto;
  missingIngredientsCount?: number;
  missingIngredientNames?: string[];
}

@Injectable({
  providedIn: 'root'
})
export class RecipeService {
  private readonly API_URL = 'http://localhost:8080/api';
  private readonly BACKEND_ORIGIN = 'http://localhost:8080';
  private readonly http = inject(HttpClient);
  private readonly userService = inject(UserService);
  private readonly catalogService = inject(CatalogService);

  private readonly STORAGE_KEY = 'kt1_recipes';
  private readonly PANTRY_KEY = 'kt1_user_pantry_ids';
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private defaultPantryIngredientIds: number[] = [1, 2, 3, 5];

  private recipesSubject = new BehaviorSubject<Recipe[]>(this.loadCachedRecipes());
  private pantryIdsSubject = new BehaviorSubject<number[]>(this.loadPantryIds());

  constructor() {
    if (this.isBrowser) {
      this.refreshRecipesFromBackend();
    }
  }

  private loadCachedRecipes(): Recipe[] {
    if (!this.isBrowser) return [];
    try {
      const saved = window.localStorage.getItem(this.STORAGE_KEY);
      return saved ? (JSON.parse(saved) as Recipe[]) : [];
    } catch {
      window.localStorage.removeItem(this.STORAGE_KEY);
      return [];
    }
  }

  private saveRecipes(recipes: Recipe[]): void {
    if (this.isBrowser) {
      window.localStorage.setItem(this.STORAGE_KEY, JSON.stringify(recipes));
    }
    this.recipesSubject.next(recipes);
  }

  private resolveMediaUrl(url?: string): string {
    if (!url) {
      return 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600';
    }
    if (url.startsWith('/uploads/')) {
      return `${this.BACKEND_ORIGIN}${url}`;
    }
    return url;
  }

  private extractCatalogName(value?: CatalogField): string | undefined {
    if (typeof value === 'string') return value;
    if (value && typeof value === 'object' && typeof value.name === 'string') {
      return value.name;
    }
    return undefined;
  }

  private extractAllergens(items: RecipeIngredientItem[]): Allergen[] {
    const byId = new Map<number, Allergen>();
    for (const item of items) {
      for (const allergen of item.ingredient.allergens ?? []) {
        byId.set(allergen.id, allergen);
      }
    }
    return Array.from(byId.values());
  }

  private mapBackendRecipe(dto: BackendRecipeDto): Recipe {
    const ingredientItems: RecipeIngredientItem[] = Array.isArray(dto.ingredients)
      ? dto.ingredients.map((item) => {
        const isBranded =
          item.ingredient?.type === 'BRANDED' ||
          item.ingredientType === 'BRANDED' ||
          Boolean(item.ingredient?.isBranded ?? item.ingredient?.branded);
        const brand = item.ingredient?.brandName ?? item.ingredient?.brand ?? item.brandName;
        const mappedAllergens: Allergen[] = Array.isArray(item.ingredient?.allergens)
          ? item.ingredient.allergens
          : (item.allergens ?? []).map((name, idx) => ({ id: idx + 1, name }));

        return {
          ingredient: {
            id: item.ingredient?.id ?? item.ingredientId ?? 0,
            name: item.ingredient?.name ?? item.ingredientName ?? 'Sastojak',
            category: item.ingredient?.category ?? { id: 1, name: item.categoryName ?? 'ostalo' },
            defaultUnit: item.ingredient?.defaultUnit ?? item.unit ?? 'gram',
            type: isBranded ? 'BRANDED' : 'GENERIC',
            brand,
            isBranded,
            brandName: brand,
            allergens: mappedAllergens
          },
          amount: item.quantity ?? item.amount ?? undefined,
          unit: item.unit ?? 'gram'
        };
      })
      : [];

    const recipeIngredients: RecipeIngredient[] = Array.isArray(dto.ingredients)
      ? dto.ingredients.map((item) => ({
        id: item.id,
        ingredientId: item.ingredient?.id ?? item.ingredientId ?? 0,
        ingredientName: item.ingredient?.name ?? item.ingredientName ?? 'Sastojak',
        categoryName: item.ingredient?.category?.name ?? item.categoryName,
        ingredientType:
          item.ingredient?.type ??
          item.ingredientType ??
          (item.ingredient?.branded || item.ingredient?.isBranded ? 'BRANDED' : 'GENERIC'),
        brandName: item.ingredient?.brandName ?? item.ingredient?.brand ?? item.brandName,
        allergens: Array.isArray(item.ingredient?.allergens)
          ? item.ingredient.allergens.map((a) => a.name)
          : (item.allergens ?? []),
        quantity: item.quantity ?? item.amount ?? null,
        unit: item.unit ?? 'gram'
      }))
      : [];

    const allergens =
      Array.isArray(dto.allergens) && dto.allergens.length > 0
        ? dto.allergens
        : this.extractAllergens(ingredientItems);

    const steps: PreparationStep[] = Array.isArray(dto.steps)
      ? [...dto.steps]
        .sort((a, b) => (a.stepOrder ?? a.stepNumber ?? 1) - (b.stepOrder ?? b.stepNumber ?? 1))
        .map((s, idx) => ({
          id: s.id,
          stepOrder: s.stepOrder ?? s.stepNumber ?? idx + 1,
          stepNumber: s.stepOrder ?? s.stepNumber ?? idx + 1,
          title: s.title,
          description: s.description,
          imageUrls: (s.imageUrls ?? []).map((u) => this.resolveMediaUrl(u)),
          preparationType: s.preparationType,
          durationMinutes: s.durationMinutes ?? null
        }))
      : [];

    const portions = dto.defaultPortions ?? dto.servings ?? 2;
    const duration = dto.totalDurationMinutes ?? dto.totalPrepTimeMinutes ?? 30;
    const mealType = this.extractCatalogName(dto.mealType) ?? dto.mealTypes?.[0] ?? 'Ručak';
    const dishType = this.extractCatalogName(dto.dishType) ?? 'Glavno jelo';
    const dietType = this.extractCatalogName(dto.dietType) ?? dto.dietTypes?.[0] ?? 'Standardna';

    return {
      id: dto.id,
      title: dto.title ?? 'Recept',
      story: dto.story ?? '',
      mealType,
      mealTypes: Array.isArray(dto.mealTypes) && dto.mealTypes.length > 0 ? dto.mealTypes : [mealType],
      dishType,
      dietType,
      dietTypes: Array.isArray(dto.dietTypes) && dto.dietTypes.length > 0 ? dto.dietTypes : [dietType],
      defaultPortions: portions,
      servings: portions,
      totalDurationMinutes: duration,
      totalPrepTimeMinutes: duration,
      mainImageUrl: this.resolveMediaUrl(dto.mainImageUrl),
      additionalImages: (dto.additionalImages ?? []).map((img) => this.resolveMediaUrl(img)),
      videoUrl: dto.videoUrl ? this.resolveMediaUrl(dto.videoUrl) : undefined,
      country: dto.country ?? dto.origin?.country,
      region: dto.region ?? dto.origin?.region,
      city: dto.city ?? dto.origin?.city,
      originLatitude: dto.originLatitude ?? dto.origin?.latitude,
      originLongitude: dto.originLongitude ?? dto.origin?.longitude,
      origin:
        dto.origin ??
        (dto.country || dto.region || dto.city
          ? {
            country: dto.country,
            region: dto.region,
            city: dto.city,
            latitude: dto.originLatitude,
            longitude: dto.originLongitude
          }
          : undefined),
      authorId: dto.authorId ?? dto.author?.id ?? 1,
      authorUsername: dto.authorUsername ?? dto.author?.username ?? 'milana_chef',
      authorRegion: dto.authorRegion ?? '',
      averageRating: dto.averageRating ?? 0,
      ratingsCount: dto.ratingsCount ?? 0,
      createdAt: dto.createdAt ?? new Date().toISOString(),
      allergens,
      ingredients: ingredientItems,
      recipeIngredients,
      steps
    };
  }

  private upsertLocalRecipe(recipe: Recipe): void {
    const current = this.recipesSubject.value;
    const exists = current.some((r) => r.id === recipe.id);
    const updated = exists
      ? current.map((r) => (r.id === recipe.id ? recipe : r))
      : [recipe, ...current];
    this.saveRecipes(updated);
    this.syncAuthorCount(recipe.authorId, updated);
  }

  // --- Sprint 5 REST API metode ---

  getUserRecipes(userId: number): Observable<Recipe[]> {
    return this.http.get<BackendRecipeDto[]>(`${this.API_URL}/users/${userId}/recipes`).pipe(
      map((items) => (items ?? []).map((dto) => this.mapBackendRecipe(dto))),
      tap((userRecipes) => {
        const others = this.recipesSubject.value.filter((r) => r.authorId !== userId);
        this.saveRecipes([...userRecipes, ...others]);
      })
    );
  }

  fetchRecipeById(id: number): Observable<Recipe> {
    return this.http.get<BackendRecipeDto>(`${this.API_URL}/recipes/${id}`).pipe(
      map((dto) => this.mapBackendRecipe(dto)),
      tap((mapped) => this.upsertLocalRecipe(mapped))
    );
  }

  createRecipe(payload: RecipeRequest): Observable<Recipe> {
    return this.http.post<BackendRecipeDto>(`${this.API_URL}/recipes`, payload).pipe(
      map((dto) => this.mapBackendRecipe(dto)),
      tap((created) => this.upsertLocalRecipe(created))
    );
  }

  updateRecipe(id: number, payload: RecipeRequest): Observable<Recipe> {
    return this.http.put<BackendRecipeDto>(`${this.API_URL}/recipes/${id}`, payload).pipe(
      map((dto) => this.mapBackendRecipe(dto)),
      tap((updated) => this.upsertLocalRecipe(updated))
    );
  }

  deleteRecipe(id: number): Observable<void> {
    const target = this.getRecipeById(id);
    return this.http.delete<void>(`${this.API_URL}/recipes/${id}`).pipe(
      tap(() => {
        const updated = this.recipesSubject.value.filter((r) => r.id !== id);
        this.saveRecipes(updated);
        if (target) {
          this.syncAuthorCount(target.authorId, updated);
        }
      })
    );
  }

  uploadMedia(file: File): Observable<{ url: string }> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<{ url: string }>(`${this.API_URL}/recipes/upload`, formData);
  }

  getIngredients(): Observable<Ingredient[]> {
    return this.catalogService.getIngredients();
  }

  getMealTypes(): Observable<CatalogItem[]> {
    return this.catalogService.getRecipeTypes().pipe(
      map((items) => items.filter((item) => item.group === 'MEAL_TYPE'))
    );
  }

  getDishTypes(): Observable<CatalogItem[]> {
    return this.catalogService.getRecipeTypes().pipe(
      map((items) => items.filter((item) => item.group === 'DISH_TYPE'))
    );
  }

  getDietTypes(): Observable<CatalogItem[]> {
    return this.catalogService.getRecipeTypes().pipe(
      map((items) => items.filter((item) => item.group === 'DIET_TYPE'))
    );
  }

  // --- Postojeće KT1 metode (za početnu stranu, pretragu i ostavu) ---

  refreshRecipesFromBackend(): void {
    forkJoin({
      latest: this.http.get<BackendRecipeDto[]>(`${this.API_URL}/recipes/latest`),
      popular: this.http.get<BackendRecipeDto[]>(`${this.API_URL}/recipes/popular`)
    }).subscribe({
      next: ({ latest, popular }) => {
        const byId = new Map<number, Recipe>();
        for (const raw of [...(latest ?? []), ...(popular ?? [])]) {
          const mapped = this.mapBackendRecipe(raw);
          byId.set(mapped.id, mapped);
        }
        this.saveRecipes(Array.from(byId.values()));
      },
      error: (err) => console.error('Greška pri učitavanju recepata:', err)
    });
  }

  fetchRecipesByIngredientsFromApi(ingredientIds: number[], maxMissing = 0): Observable<PantryRecipeMatch[]> {
    let params = new HttpParams().set('maxMissing', String(maxMissing));
    for (const id of ingredientIds) {
      params = params.append('ingredientIds', String(id));
    }

    return this.http.get<BackendPantryMatchDto[]>(`${this.API_URL}/recipes/by-ingredients`, { params }).pipe(
      map((items) =>
        (items ?? []).map((item) => {
          const source = item.recipe ?? (item as unknown as BackendRecipeDto);
          const recipe = this.mapBackendRecipe(source);
          const missingNames: string[] = item.missingIngredientNames ?? [];
          const missingCount: number = item.missingIngredientsCount ?? missingNames.length;
          return {
            recipe,
            missingIngredientsCount: missingCount,
            missingIngredientNames: missingNames,
            canPrepareImmediately: missingCount === 0
          };
        })
      )
    );
  }

  private loadPantryIds(): number[] {
    if (!this.isBrowser) return this.defaultPantryIngredientIds;
    try {
      const saved = window.localStorage.getItem(this.PANTRY_KEY);
      return saved ? (JSON.parse(saved) as number[]) : this.defaultPantryIngredientIds;
    } catch {
      window.localStorage.removeItem(this.PANTRY_KEY);
      return this.defaultPantryIngredientIds;
    }
  }

  getPantryIngredientIds(): Observable<number[]> {
    return this.pantryIdsSubject.asObservable();
  }

  togglePantryIngredient(ingredientId: number): void {
    const current = this.pantryIdsSubject.value;
    const updated = current.includes(ingredientId)
      ? current.filter((id) => id !== ingredientId)
      : [...current, ingredientId];

    if (this.isBrowser) {
      window.localStorage.setItem(this.PANTRY_KEY, JSON.stringify(updated));
    }
    this.pantryIdsSubject.next(updated);
  }

  getRecipes(): Observable<Recipe[]> {
    return this.recipesSubject.asObservable();
  }

  getRecipeById(id: number): Recipe | undefined {
    return this.recipesSubject.value.find((r) => r.id === id);
  }

  getRecipesByAuthor(username: string): Recipe[] {
    return this.recipesSubject.value.filter((r) => r.authorUsername === username);
  }

  getPopularRecipesLast30Days(recipes: Recipe[]): Recipe[] {
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    return [...recipes]
      .filter((r) => {
        const createdTime = new Date(r.createdAt).getTime();
        return isNaN(createdTime) || createdTime >= thirtyDaysAgo;
      })
      .sort((a, b) => {
        if (b.averageRating !== a.averageRating) {
          return b.averageRating - a.averageRating;
        }
        return b.ratingsCount - a.ratingsCount;
      });
  }

  getLatestRecipes(recipes: Recipe[]): Recipe[] {
    return [...recipes].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  getRecipesByAvailableIngredients(
    recipes: Recipe[],
    availableIngredientIds: number[],
    maxMissing = 0
  ): PantryRecipeMatch[] {
    const availableSet = new Set(availableIngredientIds);

    return recipes
      .map((recipe) => {
        const missingItems = recipe.ingredients.filter(
          (item) => !availableSet.has(item.ingredient.id)
        );
        const missingIngredientNames = missingItems.map((item) => item.ingredient.name);
        const missingIngredientsCount = missingItems.length;

        return {
          recipe,
          missingIngredientsCount,
          missingIngredientNames,
          canPrepareImmediately: missingIngredientsCount === 0
        };
      })
      .filter((match) => match.missingIngredientsCount <= maxMissing)
      .sort((a, b) => {
        if (a.missingIngredientsCount !== b.missingIngredientsCount) {
          return a.missingIngredientsCount - b.missingIngredientsCount;
        }
        return b.recipe.averageRating - a.recipe.averageRating;
      });
  }

  private syncAuthorCount(authorId: number, allRecipes: Recipe[]): void {
    const count = allRecipes.filter((r) => r.authorId === authorId).length;
    this.userService.updateRecipeCount(authorId, count);
  }
}
