import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { forkJoin } from 'rxjs';
import {
  PREPARATION_TYPE_LABELS,
  PreparationStep,
  PreparationType,
  Recipe,
  RecipeRequest
} from '../../../../core/models/recipe.model';
import { Allergen, Ingredient, RecipeIngredient } from '../../../../core/models/ingredient.model';
import { CatalogItem } from '../../../../core/services/catalog.service';
import { RecipeService } from '../../../../core/services/recipe.service';
import { ConfirmDialog } from '../../../../shared/components/confirm-dialog/confirm-dialog';

@Component({
  selector: 'app-recipe-form',
  standalone: false,
  templateUrl: './recipe-form.html',
  styleUrl: './recipe-form.css'
})
export class RecipeForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly recipeService = inject(RecipeService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly cdr = inject(ChangeDetectorRef);

  private readonly BACKEND_ORIGIN = 'http://localhost:8080';

  isEditMode = false;
  editingRecipeId: number | null = null;
  isSubmitting = false;
  isUploadingMedia = false;

  availableIngredients: Ingredient[] = [];
  ingredientSearchTerms: string[] = [];
  mealTypes: CatalogItem[] = [];
  dishTypes: CatalogItem[] = [];
  dietTypes: CatalogItem[] = [];
  detectedAllergens: Allergen[] = [];

  readonly preparationTypes = Object.values(PreparationType);
  readonly preparationTypeLabels = PREPARATION_TYPE_LABELS;
  readonly units: string[] = [
    'gram',
    'kilogram',
    'mililitar',
    'litar',
    'komad',
    'kašika',
    'kašičica',
    'po ukusu'
  ];

  readonly basicInfoForm = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(120)]],
    story: ['', [Validators.maxLength(2000)]],
    mealType: ['', [Validators.required]],
    dishType: ['', [Validators.required]],
    dietType: ['', [Validators.required]],
    defaultPortions: [2, [Validators.required, Validators.min(1)]],
    totalDurationMinutes: [30, [Validators.required, Validators.min(1)]],
    country: ['Srbija'],
    region: [''],
    city: [''],
    originLatitude: [null as number | null],
    originLongitude: [null as number | null]
  });

  readonly ingredientsForm = this.fb.group({
    items: this.fb.array<FormGroup>([], [Validators.minLength(1)])
  });

  readonly stepsForm = this.fb.group({
    steps: this.fb.array<FormGroup>([], [Validators.minLength(1)])
  });

  readonly mediaForm = this.fb.nonNullable.group({
    mainImageUrl: [''],
    additionalImages: this.fb.nonNullable.control<string[]>([]),
    videoUrl: ['']
  });

  get ingredientItemsArray(): FormArray<FormGroup> {
    return this.ingredientsForm.controls.items;
  }

  get stepsArray(): FormArray<FormGroup> {
    return this.stepsForm.controls.steps;
  }

  ngOnInit(): void {
    this.recipeService.getIngredients().subscribe((items) => {
      this.availableIngredients = items;
      this.recalculateAllergens();
      this.cdr.markForCheck();
    });

    this.recipeService.getMealTypes().subscribe((items) => {
      this.mealTypes = items;
      if (!this.basicInfoForm.controls.mealType.value && items.length > 0) {
        this.basicInfoForm.patchValue({ mealType: items[0].name });
      }
      this.cdr.markForCheck();
    });

    this.recipeService.getDishTypes().subscribe((items) => {
      this.dishTypes = items;
      if (!this.basicInfoForm.controls.dishType.value && items.length > 0) {
        this.basicInfoForm.patchValue({ dishType: items[0].name });
      }
      this.cdr.markForCheck();
    });

    this.recipeService.getDietTypes().subscribe((items) => {
      this.dietTypes = items;
      if (!this.basicInfoForm.controls.dietType.value && items.length > 0) {
        this.basicInfoForm.patchValue({ dietType: items[0].name });
      }
      this.cdr.markForCheck();
    });

    this.ingredientsForm.valueChanges.subscribe(() => this.recalculateAllergens());

    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.isEditMode = true;
      this.editingRecipeId = Number(idParam);
      this.loadRecipeForEdit(this.editingRecipeId);
    } else {
      this.addIngredientRow();
      this.addStepRow();
    }
  }

  private loadRecipeForEdit(id: number): void {
    const cached = this.recipeService.getRecipeById(id);
    if (cached) {
      this.patchFormWithRecipe(cached);
    }

    this.recipeService.fetchRecipeById(id).subscribe({
      next: (recipe) => {
        this.patchFormWithRecipe(recipe);
        this.cdr.markForCheck();
      },
      error: () => {
        if (!cached) {
          this.snackBar.open('Recept nije pronađen.', 'Zatvori', { duration: 3500 });
          this.router.navigate(['/profile']);
        }
      }
    });
  }

  private patchFormWithRecipe(recipe: Recipe): void {
    this.basicInfoForm.patchValue({
      title: recipe.title,
      story: recipe.story ?? '',
      mealType: this.extractCatalogName(recipe.mealType),
      dishType: this.extractCatalogName(recipe.dishType),
      dietType: this.extractCatalogName(recipe.dietType),
      defaultPortions: recipe.defaultPortions,
      totalDurationMinutes: recipe.totalDurationMinutes,
      country: recipe.country ?? '',
      region: recipe.region ?? '',
      city: recipe.city ?? '',
      originLatitude: recipe.originLatitude ?? null,
      originLongitude: recipe.originLongitude ?? null
    });

    this.ingredientItemsArray.clear();
    this.ingredientSearchTerms = [];
    if (recipe.recipeIngredients && recipe.recipeIngredients.length > 0) {
      for (const item of recipe.recipeIngredients) {
        this.addIngredientRow(item.ingredientId, item.quantity ?? null, item.unit);
      }
    } else if (recipe.ingredients.length > 0) {
      for (const item of recipe.ingredients) {
        this.addIngredientRow(item.ingredient.id, item.amount ?? null, item.unit);
      }
    } else {
      this.addIngredientRow();
    }

    this.stepsArray.clear();
    if (recipe.steps.length > 0) {
      for (const step of recipe.steps) {
        this.addStepRow(step);
      }
    } else {
      this.addStepRow();
    }

    this.mediaForm.patchValue({
      mainImageUrl: recipe.mainImageUrl ?? '',
      additionalImages: recipe.additionalImages ?? [],
      videoUrl: recipe.videoUrl ?? ''
    });

    this.recalculateAllergens();
  }

  // --- Sastojci, filtriranje, brendiranje i alergeni ---

  addIngredientRow(
    ingredientId: number | null = null,
    quantity: number | null = null,
    unit = 'gram'
  ): void {
    const row = this.fb.group({
      ingredientId: [ingredientId, [Validators.required]],
      quantity: [quantity, [Validators.min(0.01)]],
      unit: [unit, [Validators.required]]
    });

    row.get('ingredientId')?.valueChanges.subscribe((selectedId) => {
      const found = this.availableIngredients.find((i) => i.id === selectedId);
      if (found?.defaultUnit) {
        row.patchValue({ unit: found.defaultUnit }, { emitEvent: false });
      }
    });

    this.ingredientItemsArray.push(row);
    this.ingredientSearchTerms.push('');
  }

  removeIngredientRow(index: number): void {
    if (this.ingredientItemsArray.length > 1) {
      this.ingredientItemsArray.removeAt(index);
      this.ingredientSearchTerms.splice(index, 1);
    }
  }

  onIngredientSearchChange(index: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    this.ingredientSearchTerms[index] = input.value;
  }

  getFilteredIngredients(index: number): Ingredient[] {
    const term = (this.ingredientSearchTerms[index] ?? '').trim().toLowerCase();
    if (!term) {
      return this.availableIngredients;
    }
    return this.availableIngredients.filter(
      (ing) =>
        ing.name.toLowerCase().includes(term) ||
        (ing.brandName ?? ing.brand ?? '').toLowerCase().includes(term)
    );
  }

  getIngredientById(id: number | null): Ingredient | undefined {
    if (!id) return undefined;
    return this.availableIngredients.find((i) => i.id === id);
  }

  isBrandedIngredient(ing?: Ingredient): boolean {
    if (!ing) return false;
    return ing.type === 'BRANDED' || Boolean(ing.isBranded);
  }

  recalculateAllergens(): void {
    const byId = new Map<number, Allergen>();
    for (const ctrl of this.ingredientItemsArray.controls) {
      const id = ctrl.get('ingredientId')?.value as number | null;
      const ingredient = this.getIngredientById(id);
      for (const allergen of ingredient?.allergens ?? []) {
        byId.set(allergen.id, allergen);
      }
    }
    this.detectedAllergens = Array.from(byId.values());
  }

  // --- Koraci pripreme, promena redosleda i uslovni validator trajanja ---

  addStepRow(existing?: PreparationStep): void {
    const nextOrder = this.stepsArray.length + 1;
    const stepGroup = this.fb.group({
      stepOrder: [existing?.stepOrder ?? nextOrder, [Validators.required, Validators.min(1)]],
      title: [existing?.title ?? '', [Validators.required, Validators.maxLength(150)]],
      description: [existing?.description ?? '', [Validators.required, Validators.maxLength(2000)]],
      preparationType: [
        (existing?.preparationType as PreparationType) ?? PreparationType.KUVANJE,
        [Validators.required]
      ],
      durationMinutes: [existing?.durationMinutes ?? (null as number | null)],
      imageUrls: [existing?.imageUrls ?? ([] as string[])]
    });

    this.applyDurationValidator(stepGroup);

    stepGroup.get('preparationType')?.valueChanges.subscribe(() => {
      this.applyDurationValidator(stepGroup, true);
      this.cdr.markForCheck();
    });

    this.stepsArray.push(stepGroup);
  }

  private applyDurationValidator(stepGroup: FormGroup, markTouched = false): void {
    const prepType = stepGroup.get('preparationType')?.value as PreparationType | undefined;
    const durationCtrl = stepGroup.get('durationMinutes');
    if (!durationCtrl) return;

    const isOptional =
      prepType === PreparationType.BEZ_TERMICKE_OBRADE || prepType === PreparationType.OSTALO;

    if (isOptional) {
      durationCtrl.setValidators([Validators.min(0)]);
    } else {
      durationCtrl.setValidators([Validators.required, Validators.min(1)]);
    }

    durationCtrl.updateValueAndValidity({ emitEvent: false });
    if (markTouched && this.isStepDurationRequired(stepGroup)) {
      durationCtrl.markAsTouched();
    }
  }

  removeStepRow(index: number): void {
    if (this.stepsArray.length > 1) {
      this.stepsArray.removeAt(index);
      this.recalculateStepOrders();
    }
  }

  moveStepUp(index: number): void {
    if (index <= 0) return;
    const current = this.stepsArray.at(index);
    const previous = this.stepsArray.at(index - 1);
    this.stepsArray.setControl(index - 1, current);
    this.stepsArray.setControl(index, previous);
    this.recalculateStepOrders();
  }

  moveStepDown(index: number): void {
    if (index >= this.stepsArray.length - 1) return;
    const current = this.stepsArray.at(index);
    const next = this.stepsArray.at(index + 1);
    this.stepsArray.setControl(index + 1, current);
    this.stepsArray.setControl(index, next);
    this.recalculateStepOrders();
  }

  private recalculateStepOrders(): void {
    this.stepsArray.controls.forEach((ctrl, idx) => {
      ctrl.patchValue({ stepOrder: idx + 1 }, { emitEvent: false });
    });
  }

  isStepDurationRequired(stepGroup: FormGroup): boolean {
    const type = stepGroup.get('preparationType')?.value as PreparationType | undefined;
    return type !== PreparationType.BEZ_TERMICKE_OBRADE && type !== PreparationType.OSTALO;
  }

  getStepImageUrls(stepGroup: FormGroup): string[] {
    return (stepGroup.get('imageUrls')?.value as string[]) ?? [];
  }

  onStepFilesSelected(stepIndex: number, files: File[]): void {
    if (files.length === 0) return;
    const stepGroup = this.stepsArray.at(stepIndex);
    this.isUploadingMedia = true;

    forkJoin(files.map((f) => this.recipeService.uploadMedia(f))).subscribe({
      next: (responses) => {
        const uploaded = responses.map((res) => this.normalizeUploadedUrl(res.url));
        const existing = this.getStepImageUrls(stepGroup);
        stepGroup.patchValue({ imageUrls: [...existing, ...uploaded] });
        this.isUploadingMedia = false;
        this.snackBar.open('Fotografije koraka su uspešno otpremljene.', 'Zatvori', {
          duration: 3000
        });
        this.cdr.markForCheck();
      },
      error: () => {
        this.isUploadingMedia = false;
        this.snackBar.open('Greška pri otpremanju fotografija koraka.', 'Zatvori', {
          duration: 3500
        });
        this.cdr.markForCheck();
      }
    });
  }

  removeStepImage(stepIndex: number, imageIndex: number): void {
    const stepGroup = this.stepsArray.at(stepIndex);
    const updated = this.getStepImageUrls(stepGroup).filter((_, idx) => idx !== imageIndex);
    stepGroup.patchValue({ imageUrls: updated });
  }

  // --- Mediji recepta (DragDropUpload) ---

  private normalizeUploadedUrl(url: string): string {
    return url.startsWith('/uploads/') ? `${this.BACKEND_ORIGIN}${url}` : url;
  }

  onMainImageFilesSelected(files: File[]): void {
    if (files.length === 0) return;
    this.isUploadingMedia = true;
    this.recipeService.uploadMedia(files[0]).subscribe({
      next: (res) => {
        this.mediaForm.patchValue({ mainImageUrl: this.normalizeUploadedUrl(res.url) });
        this.isUploadingMedia = false;
        this.snackBar.open('Glavna slika je otpremljena.', 'Zatvori', { duration: 2500 });
        this.cdr.markForCheck();
      },
      error: () => {
        this.isUploadingMedia = false;
        this.snackBar.open('Greška pri otpremanju glavne slike.', 'Zatvori', { duration: 3500 });
        this.cdr.markForCheck();
      }
    });
  }

  removeMainImage(): void {
    this.mediaForm.patchValue({ mainImageUrl: '' });
  }

  onAdditionalImageFilesSelected(files: File[]): void {
    if (files.length === 0) return;
    this.isUploadingMedia = true;
    forkJoin(files.map((f) => this.recipeService.uploadMedia(f))).subscribe({
      next: (responses) => {
        const uploaded = responses.map((res) => this.normalizeUploadedUrl(res.url));
        const current = this.mediaForm.controls.additionalImages.value;
        this.mediaForm.patchValue({ additionalImages: [...current, ...uploaded] });
        this.isUploadingMedia = false;
        this.snackBar.open('Dodatne fotografije su otpremljene.', 'Zatvori', { duration: 2500 });
        this.cdr.markForCheck();
      },
      error: () => {
        this.isUploadingMedia = false;
        this.snackBar.open('Greška pri otpremanju dodatnih slika.', 'Zatvori', { duration: 3500 });
        this.cdr.markForCheck();
      }
    });
  }

  removeAdditionalImage(index: number): void {
    const updated = this.mediaForm.controls.additionalImages.value.filter((_, idx) => idx !== index);
    this.mediaForm.patchValue({ additionalImages: updated });
  }

  onVideoFilesSelected(files: File[]): void {
    if (files.length === 0) return;
    this.isUploadingMedia = true;
    this.recipeService.uploadMedia(files[0]).subscribe({
      next: (res) => {
        this.mediaForm.patchValue({ videoUrl: this.normalizeUploadedUrl(res.url) });
        this.isUploadingMedia = false;
        this.snackBar.open('Video zapis je otpremljen.', 'Zatvori', { duration: 2500 });
        this.cdr.markForCheck();
      },
      error: () => {
        this.isUploadingMedia = false;
        this.snackBar.open('Greška pri otpremanju videa.', 'Zatvori', { duration: 3500 });
        this.cdr.markForCheck();
      }
    });
  }

  // --- Čuvanje recepta (sa potvrdom kod izmene) ---

  onSubmit(): void {
    if (
      this.basicInfoForm.invalid ||
      this.ingredientsForm.invalid ||
      this.stepsForm.invalid ||
      this.isSubmitting
    ) {
      this.basicInfoForm.markAllAsTouched();
      this.ingredientsForm.markAllAsTouched();
      this.stepsForm.markAllAsTouched();
      this.snackBar.open('Proverite obavezna polja pre čuvanja recepta.', 'Zatvori', {
        duration: 3500
      });
      return;
    }

    if (this.isEditMode) {
      const dialogRef = this.dialog.open(ConfirmDialog, {
        data: {
          title: 'Potvrda izmene recepta',
          message: 'Da li ste sigurni da želite da sačuvate izmene na ovom receptu?',
          confirmText: 'Sačuvaj izmene',
          cancelText: 'Otkaži'
        }
      });

      dialogRef.afterClosed().subscribe((confirmed: boolean) => {
        if (confirmed) {
          this.executeSave();
        }
      });
    } else {
      this.executeSave();
    }
  }

  private executeSave(): void {
    const basic = this.basicInfoForm.getRawValue();
    const media = this.mediaForm.getRawValue();

    const ingredients: RecipeIngredient[] = this.ingredientItemsArray.controls.map((ctrl) => ({
      ingredientId: Number(ctrl.get('ingredientId')?.value),
      quantity: this.toNullableNumber(ctrl.get('quantity')?.value),
      unit: String(ctrl.get('unit')?.value ?? 'gram')
    }));

    const steps: PreparationStep[] = this.stepsArray.controls.map((ctrl, idx) => ({
      stepOrder: idx + 1,
      title: String(ctrl.get('title')?.value ?? '').trim(),
      description: String(ctrl.get('description')?.value ?? '').trim(),
      preparationType: ctrl.get('preparationType')?.value as PreparationType,
      durationMinutes: this.toNullableNumber(ctrl.get('durationMinutes')?.value),
      imageUrls: (ctrl.get('imageUrls')?.value as string[]) ?? []
    }));

    const payload: RecipeRequest = {
      title: basic.title.trim(),
      story: basic.story.trim(),
      mealType: basic.mealType,
      dishType: basic.dishType,
      dietType: basic.dietType,
      defaultPortions: Number(basic.defaultPortions),
      totalDurationMinutes: Number(basic.totalDurationMinutes),
      mainImageUrl: media.mainImageUrl.trim() || undefined,
      additionalImages: media.additionalImages,
      videoUrl: media.videoUrl.trim() || undefined,
      country: basic.country.trim() || undefined,
      region: basic.region.trim() || undefined,
      city: basic.city.trim() || undefined,
      originLatitude: basic.originLatitude,
      originLongitude: basic.originLongitude,
      ingredients,
      steps
    };

    this.isSubmitting = true;
    const request$ =
      this.isEditMode && this.editingRecipeId !== null
        ? this.recipeService.updateRecipe(this.editingRecipeId, payload)
        : this.recipeService.createRecipe(payload);

    request$.subscribe({
      next: () => {
        this.isSubmitting = false;
        this.snackBar.open(
          this.isEditMode ? 'Recept je uspešno ažuriran.' : 'Recept je uspešno objavljen.',
          'Zatvori',
          { duration: 3500 }
        );
        this.router.navigate(['/profile']);
      },
      error: (err) => {
        this.isSubmitting = false;
        const msg =
          err?.error?.detail ??
          err?.error?.message ??
          err?.error?.title ??
          'Greška prilikom čuvanja recepta.';
        this.snackBar.open(msg, 'Zatvori', { duration: 4000 });
        this.cdr.markForCheck();
      }
    });
  }

  private extractCatalogName(value: unknown): string {
    if (typeof value === 'string') return value;
    if (value && typeof value === 'object' && 'name' in value) {
      return String((value as { name: unknown }).name ?? '');
    }
    return '';
  }

  private toNullableNumber(value: unknown): number | null {
    if (value === null || value === undefined || value === '') return null;
    const num = Number(value);
    return Number.isNaN(num) ? null : num;
  }
}
