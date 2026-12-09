import { inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable } from 'rxjs';
import { Allergen, Ingredient, IngredientCategory, IngredientType } from '../models/ingredient.model';

export interface CatalogItem {
  id: number;
  name: string;
  group: 'MEAL_TYPE' | 'DISH_TYPE' | 'DIET_TYPE';
}

interface CatalogResponseDto {
  id?: number;
  name?: string;
  group?: 'MEAL_TYPE' | 'DISH_TYPE' | 'DIET_TYPE';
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
  private readonly TYPES_KEY = 'kt1_catalog_types';
  private readonly CATS_KEY = 'kt1_catalog_categories';
  private readonly ALLERGENS_KEY = 'kt1_catalog_allergens';

  private readonly http = inject(HttpClient);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private defaultTypes: CatalogItem[] = [
    { id: 1, name: 'doručak', group: 'MEAL_TYPE' },
    { id: 2, name: 'ručak', group: 'MEAL_TYPE' },
    { id: 3, name: 'večera', group: 'MEAL_TYPE' },
    { id: 4, name: 'glavna jela', group: 'MEAL_TYPE' },
    { id: 5, name: 'predjela', group: 'MEAL_TYPE' },
    { id: 6, name: 'salate', group: 'MEAL_TYPE' },
    { id: 7, name: 'deserti', group: 'MEAL_TYPE' },
    { id: 8, name: 'pića', group: 'MEAL_TYPE' },
    { id: 9, name: 'supa', group: 'DISH_TYPE' },
    { id: 10, name: 'testenina', group: 'DISH_TYPE' },
    { id: 11, name: 'pica', group: 'DISH_TYPE' },
    { id: 12, name: 'sendvič', group: 'DISH_TYPE' },
    { id: 13, name: 'jelo od mesa', group: 'DISH_TYPE' },
    { id: 14, name: 'pekarski proizvod', group: 'DISH_TYPE' },
    { id: 15, name: 'kolač', group: 'DISH_TYPE' },
    { id: 16, name: 'palačinke', group: 'DISH_TYPE' },
    { id: 17, name: 'vegetarijanska', group: 'DIET_TYPE' },
    { id: 18, name: 'veganska', group: 'DIET_TYPE' },
    { id: 19, name: 'posna', group: 'DIET_TYPE' },
    { id: 20, name: 'mrsna', group: 'DIET_TYPE' },
    { id: 21, name: 'hrono', group: 'DIET_TYPE' },
    { id: 22, name: 'pesketarijanska', group: 'DIET_TYPE' }
  ];

  private defaultCategories: IngredientCategory[] = [
    { id: 1, name: 'povrće' },
    { id: 2, name: 'voće' },
    { id: 3, name: 'meso' },
    { id: 4, name: 'riba' },
    { id: 5, name: 'mlečni proizvodi' },
    { id: 6, name: 'žitarice' },
    { id: 7, name: 'začini' },
    { id: 8, name: 'orašasti plodovi' }
  ];

  private defaultAllergens: Allergen[] = [
    { id: 1, name: 'gluten' },
    { id: 2, name: 'mleko' },
    { id: 3, name: 'jaja' },
    { id: 4, name: 'kikiriki' },
    { id: 5, name: 'orašasti plodovi' },
    { id: 6, name: 'soja' }
  ];

  private recipeTypesSubject = new BehaviorSubject<CatalogItem[]>(
    this.loadFromStorage(this.TYPES_KEY, this.defaultTypes)
  );
  private categoriesSubject = new BehaviorSubject<IngredientCategory[]>(
    this.loadFromStorage(this.CATS_KEY, this.defaultCategories)
  );
  private allergensSubject = new BehaviorSubject<Allergen[]>(
    this.loadFromStorage(this.ALLERGENS_KEY, this.defaultAllergens)
  );
  private ingredientsSubject = new BehaviorSubject<Ingredient[]>([]);

  constructor() {
    if (this.isBrowser) {
      this.refreshIngredientsFromBackend();
    }
  }

  private loadFromStorage<T>(key: string, fallback: T): T {
    if (!this.isBrowser) return fallback;
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  }

  private saveToStorage<T>(key: string, value: T): void {
    if (this.isBrowser) {
      window.localStorage.setItem(key, JSON.stringify(value));
    }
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

  getRecipeTypes(): Observable<CatalogItem[]> { return this.recipeTypesSubject.asObservable(); }
  getCategories(): Observable<IngredientCategory[]> { return this.categoriesSubject.asObservable(); }
  getAllergens(): Observable<Allergen[]> { return this.allergensSubject.asObservable(); }
  getIngredients(): Observable<Ingredient[]> { return this.ingredientsSubject.asObservable(); }

  addRecipeType(name: string, group: CatalogItem['group']): void {
    this.http.post<CatalogResponseDto>(`${this.API_URL}/admin/catalogs/recipe-types`, { name, group }).subscribe({
      next: (created) => {
        const current = this.recipeTypesSubject.value;
        const nextId = created?.id ?? (current.length ? Math.max(...current.map(i => i.id)) + 1 : 1);
        const updated: CatalogItem[] = [
          ...current,
          { id: nextId, name: created?.name ?? name, group: created?.group ?? group }
        ];
        this.saveToStorage(this.TYPES_KEY, updated);
        this.recipeTypesSubject.next(updated);
      },
      error: (err) => {
        if (err?.status === 409 && this.isBrowser) {
          window.alert(`Stavka "${name}" već postoji u bazi (409 Conflict).`);
        } else {
          console.error('Greška pri dodavanju tipa:', err);
        }
      }
    });
  }

  deleteRecipeType(id: number): void {
    this.http.delete(`${this.API_URL}/admin/catalogs/recipe-types/${id}`).subscribe({
      next: () => {
        const updated = this.recipeTypesSubject.value.filter(i => i.id !== id);
        this.saveToStorage(this.TYPES_KEY, updated);
        this.recipeTypesSubject.next(updated);
      },
      error: (err) => {
        if (err?.status === 409 && this.isBrowser) {
          window.alert('Nije moguće obrisati stavku jer je povezana sa postojećim podacima.');
        } else {
          console.error('Greška pri brisanju tipa:', err);
        }
      }
    });
  }

  addCategory(name: string): void {
    this.http.post<CatalogResponseDto>(`${this.API_URL}/admin/catalogs/categories`, { name }).subscribe({
      next: (created) => {
        const current = this.categoriesSubject.value;
        const nextId = created?.id ?? (current.length ? Math.max(...current.map(i => i.id)) + 1 : 1);
        const updated: IngredientCategory[] = [...current, { id: nextId, name: created?.name ?? name }];
        this.saveToStorage(this.CATS_KEY, updated);
        this.categoriesSubject.next(updated);
      },
      error: (err) => {
        if (err?.status === 409 && this.isBrowser) {
          window.alert(`Kategorija "${name}" već postoji u bazi (409 Conflict).`);
        } else {
          console.error('Greška pri dodavanju kategorije:', err);
        }
      }
    });
  }

  deleteCategory(id: number): void {
    this.http.delete(`${this.API_URL}/admin/catalogs/categories/${id}`).subscribe({
      next: () => {
        const updated = this.categoriesSubject.value.filter(i => i.id !== id);
        this.saveToStorage(this.CATS_KEY, updated);
        this.categoriesSubject.next(updated);
      },
      error: (err) => {
        if (err?.status === 409 && this.isBrowser) {
          window.alert('Nije moguće obrisati kategoriju jer sadrži postojeće namirnice.');
        } else {
          console.error('Greška pri brisanju kategorije:', err);
        }
      }
    });
  }

  addAllergen(name: string): void {
    this.http.post<CatalogResponseDto>(`${this.API_URL}/admin/catalogs/allergens`, { name }).subscribe({
      next: (created) => {
        const current = this.allergensSubject.value;
        const nextId = created?.id ?? (current.length ? Math.max(...current.map(i => i.id)) + 1 : 1);
        const updated: Allergen[] = [...current, { id: nextId, name: created?.name ?? name }];
        this.saveToStorage(this.ALLERGENS_KEY, updated);
        this.allergensSubject.next(updated);
      },
      error: (err) => {
        if (err?.status === 409 && this.isBrowser) {
          window.alert(`Alergen "${name}" već postoji u bazi (409 Conflict).`);
        } else {
          console.error('Greška pri dodavanju alergena:', err);
        }
      }
    });
  }

  deleteAllergen(id: number): void {
    this.http.delete(`${this.API_URL}/admin/catalogs/allergens/${id}`).subscribe({
      next: () => {
        const updated = this.allergensSubject.value.filter(i => i.id !== id);
        this.saveToStorage(this.ALLERGENS_KEY, updated);
        this.allergensSubject.next(updated);
      },
      error: (err) => {
        if (err?.status === 409 && this.isBrowser) {
          window.alert('Nije moguće obrisati alergen jer je povezan sa postojećim namirnicama.');
        } else {
          console.error('Greška pri brisanju alergena:', err);
        }
      }
    });
  }
}
