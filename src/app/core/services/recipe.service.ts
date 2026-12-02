import { inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { BehaviorSubject, Observable, forkJoin, map } from 'rxjs';
import { Recipe } from '../models/recipe.model';
import { UserService } from './user.service';

export interface PantryRecipeMatch {
  recipe: Recipe;
  missingIngredientsCount: number;
  missingIngredientNames: string[];
  canPrepareImmediately: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class RecipeService {
  private readonly API_URL = 'http://localhost:8080/api';
  private readonly http = inject(HttpClient);
  private readonly userService = inject(UserService);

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
    const saved = window.localStorage.getItem(this.STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  }

  private saveRecipes(recipes: Recipe[]): void {
    if (this.isBrowser) {
      window.localStorage.setItem(this.STORAGE_KEY, JSON.stringify(recipes));
    }
    this.recipesSubject.next(recipes);
  }

  private mapBackendRecipe(dto: any): Recipe {
    return {
      id: dto.id,
      title: dto.title ?? 'Recept',
      authorId: dto.authorId ?? 1,
      authorUsername: dto.authorUsername ?? 'milana_chef',
      authorRegion: dto.authorRegion ?? '',
      mealTypes: Array.isArray(dto.mealTypes) ? dto.mealTypes : ['ručak'],
      dishType: dto.dishType ?? 'glavno jelo',
      dietTypes: Array.isArray(dto.dietTypes) ? dto.dietTypes : [],
      allergens: Array.isArray(dto.allergens) ? dto.allergens : [],
      servings: dto.servings ?? 2,
      totalPrepTimeMinutes: dto.totalPrepTimeMinutes ?? 30,
      mainImageUrl: dto.mainImageUrl ?? 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600',
      videoUrl: dto.videoUrl,
      ingredients: Array.isArray(dto.ingredients)
        ? dto.ingredients.map((item: any) => ({
          ingredient: {
            id: item.ingredient?.id ?? item.ingredientId ?? 0,
            name: item.ingredient?.name ?? item.ingredientName ?? 'Sastojak',
            category: item.ingredient?.category ?? { id: 1, name: 'ostalo' },
            defaultUnit: item.ingredient?.defaultUnit ?? item.unit ?? 'gram',
            isBranded: item.ingredient?.isBranded ?? item.ingredient?.branded ?? false,
            brandName: item.ingredient?.brandName,
            allergens: item.ingredient?.allergens ?? []
          },
          amount: item.amount,
          unit: item.unit ?? 'gram'
        }))
        : [],
      steps: Array.isArray(dto.steps) ? dto.steps : [],
      origin: dto.origin ?? (dto.authorRegion ? { country: 'Srbija', region: dto.authorRegion } : undefined),
      story: dto.story ?? '',
      averageRating: dto.averageRating ?? 0,
      ratingsCount: dto.ratingsCount ?? 0,
      createdAt: dto.createdAt ?? new Date().toISOString()
    };
  }

  refreshRecipesFromBackend(): void {
    forkJoin({
      latest: this.http.get<any[]>(`${this.API_URL}/recipes/latest`),
      popular: this.http.get<any[]>(`${this.API_URL}/recipes/popular`)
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

    return this.http.get<any[]>(`${this.API_URL}/recipes/by-ingredients`, { params }).pipe(
      map((items) =>
        (items ?? []).map((item) => {
          const recipe = this.mapBackendRecipe(item.recipe ?? item);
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
    const saved = window.localStorage.getItem(this.PANTRY_KEY);
    return saved ? JSON.parse(saved) : this.defaultPantryIngredientIds;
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
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }

  getRecipesByAvailableIngredients(
    recipes: Recipe[],
    availableIngredientIds: number[],
    maxMissing = 0,
  ): PantryRecipeMatch[] {
    const availableSet = new Set(availableIngredientIds);

    return recipes
      .map((recipe) => {
        const missingItems = recipe.ingredients.filter(
          (item) => !availableSet.has(item.ingredient.id),
        );
        const missingIngredientNames = missingItems.map((item) => item.ingredient.name);
        const missingIngredientsCount = missingItems.length;

        return {
          recipe,
          missingIngredientsCount,
          missingIngredientNames,
          canPrepareImmediately: missingIngredientsCount === 0,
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

  createRecipe(
    recipeData: Omit<Recipe, 'id' | 'createdAt' | 'averageRating' | 'ratingsCount'>,
  ): Recipe {
    const current = this.recipesSubject.value;
    const nextId = current.length ? Math.max(...current.map((r) => r.id)) + 1 : 1;
    const newRecipe: Recipe = {
      ...recipeData,
      id: nextId,
      averageRating: 0,
      ratingsCount: 0,
      createdAt: new Date().toISOString(),
    };
    const updated = [newRecipe, ...current];
    this.saveRecipes(updated);
    this.syncAuthorCount(newRecipe.authorId, updated);
    return newRecipe;
  }

  updateRecipe(id: number, updatedData: Partial<Recipe>): void {
    const updated = this.recipesSubject.value.map((r) =>
      r.id === id ? { ...r, ...updatedData } : r,
    );
    this.saveRecipes(updated);
  }

  deleteRecipe(id: number): void {
    const target = this.getRecipeById(id);
    const updated = this.recipesSubject.value.filter((r) => r.id !== id);
    this.saveRecipes(updated);
    if (target) {
      this.syncAuthorCount(target.authorId, updated);
    }
  }

  private syncAuthorCount(authorId: number, allRecipes: Recipe[]): void {
    const count = allRecipes.filter((r) => r.authorId === authorId).length;
    this.userService.updateRecipeCount(authorId, count);
  }
}
