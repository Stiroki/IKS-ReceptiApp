import { inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { Allergen, Ingredient, IngredientCategory, IngredientType } from '../models/ingredient.model';

export interface CatalogItem {
  id: number;
  name: string;
  group: 'MEAL_TYPE' | 'DISH_TYPE' | 'DIET_TYPE';
}

interface CatalogResponseDto {
  id: number;
  name: string;
  group: 'MEAL_TYPE' | 'DISH_TYPE' | 'DIET_TYPE';
}

interface BackendIngredientDto {
  id: number;
  name: string;
  category?: IngredientCategory;
  defaultUnit?: string;
  type?: IngredientType;
  isBranded?: boolean;
  branded?: boolean;
  brandName?: string;
  allergens?: Allergen[];
}

@Injectable({
  providedIn: 'root'
})
export class CatalogService {
  private readonly API_URL = 'http://localhost:8080/api';
  private readonly http = inject(HttpClient);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly recipeTypesSubject = new BehaviorSubject<CatalogItem[]>([]);
  private readonly categoriesSubject = new BehaviorSubject<IngredientCategory[]>([]);
  private readonly allergensSubject = new BehaviorSubject<Allergen[]>([]);
  private readonly ingredientsSubject = new BehaviorSubject<Ingredient[]>([]);

  constructor() {
    if (this.isBrowser) {
      this.refreshAllCatalogs();
    }
  }

  refreshAllCatalogs(): void {
    this.refreshRecipeTypesFromBackend();
    this.refreshCategoriesFromBackend();
    this.refreshAllergensFromBackend();
    this.refreshIngredientsFromBackend();
  }

  refreshRecipeTypesFromBackend(): void {
    this.http.get<CatalogResponseDto[]>(`${this.API_URL}/catalogs/recipe-types`).subscribe({
      next: (items) => this.recipeTypesSubject.next(items ?? []),
      error: (err) => console.error('Greška pri učitavanju šifarnika tipova recepata:', err)
    });
  }

  refreshCategoriesFromBackend(): void {
    this.http.get<IngredientCategory[]>(`${this.API_URL}/catalogs/categories`).subscribe({
      next: (items) => this.categoriesSubject.next(items ?? []),
      error: (err) => console.error('Greška pri učitavanju kategorija:', err)
    });
  }

  refreshAllergensFromBackend(): void {
    this.http.get<Allergen[]>(`${this.API_URL}/catalogs/allergens`).subscribe({
      next: (items) => this.allergensSubject.next(items ?? []),
      error: (err) => console.error('Greška pri učitavanju alergena:', err)
    });
  }

  refreshIngredientsFromBackend(): void {
    this.http.get<BackendIngredientDto[]>(`${this.API_URL}/catalogs/ingredients`).subscribe({
      next: (items) => {
        const mapped: Ingredient[] = (items ?? []).map((ing) => {
          const isBranded = ing.type === 'BRANDED' || Boolean(ing.isBranded ?? ing.branded);
          return {
            id: ing.id,
            name: ing.name,
            category: ing.category ?? { id: 1, name: 'ostalo' },
            defaultUnit: ing.defaultUnit ?? 'gram',
            type: isBranded ? 'BRANDED' : 'GENERIC',
            isBranded,
            brandName: ing.brandName,
            allergens: ing.allergens ?? []
          };
        });
        this.ingredientsSubject.next(mapped);
      },
      error: (err) => console.error('Greška pri učitavanju namirnica:', err)
    });
  }

  getRecipeTypes(): Observable<CatalogItem[]> {
    return this.recipeTypesSubject.asObservable();
  }

  getCategories(): Observable<IngredientCategory[]> {
    return this.categoriesSubject.asObservable();
  }

  getAllergens(): Observable<Allergen[]> {
    return this.allergensSubject.asObservable();
  }

  getIngredients(): Observable<Ingredient[]> {
    return this.ingredientsSubject.asObservable();
  }

  addRecipeType(name: string, group: CatalogItem['group']): Observable<CatalogResponseDto> {
    return this.http
      .post<CatalogResponseDto>(`${this.API_URL}/admin/catalogs/recipe-types`, { name, group })
      .pipe(
        tap((created) => {
          this.recipeTypesSubject.next([...this.recipeTypesSubject.value, created]);
        })
      );
  }

  deleteRecipeType(id: number): Observable<void> {
    return this.http.delete<void>(`${this.API_URL}/admin/catalogs/recipe-types/${id}`).pipe(
      tap(() => {
        this.recipeTypesSubject.next(this.recipeTypesSubject.value.filter((i) => i.id !== id));
      })
    );
  }

  addCategory(name: string): Observable<IngredientCategory> {
    return this.http
      .post<IngredientCategory>(`${this.API_URL}/admin/catalogs/categories`, { name })
      .pipe(
        tap((created) => {
          this.categoriesSubject.next([...this.categoriesSubject.value, created]);
        })
      );
  }

  deleteCategory(id: number): Observable<void> {
    return this.http.delete<void>(`${this.API_URL}/admin/catalogs/categories/${id}`).pipe(
      tap(() => {
        this.categoriesSubject.next(this.categoriesSubject.value.filter((i) => i.id !== id));
      })
    );
  }

  addAllergen(name: string): Observable<Allergen> {
    return this.http.post<Allergen>(`${this.API_URL}/admin/catalogs/allergens`, { name }).pipe(
      tap((created) => {
        this.allergensSubject.next([...this.allergensSubject.value, created]);
      })
    );
  }

  deleteAllergen(id: number): Observable<void> {
    return this.http.delete<void>(`${this.API_URL}/admin/catalogs/allergens/${id}`).pipe(
      tap(() => {
        this.allergensSubject.next(this.allergensSubject.value.filter((i) => i.id !== id));
      })
    );
  }
}
