import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormGroup,
  ValidationErrors,
  ValidatorFn,
  Validators
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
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

export function conditionalDurationValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const group = control as FormGroup;
    const prepType = group.get('preparationType')?.value as PreparationType | string | undefined;
    const duration = group.get('durationMinutes')?.value as number | null | undefined;

    if (!prepType) {
      return null;
    }

    const isDurationOptional =
      prepType === PreparationType.BEZ_TERMICKE_OBRADE || prepType === PreparationType.OSTALO;

    if (!isDurationOptional && (duration === null || duration === undefined || duration <= 0)) {
      return { durationRequiredForThermalStep: true };
    }

    return null;
  };
}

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
  private readonly snackBar = inject(MatSnackBar);
  private readonly cdr = inject(ChangeDetectorRef);

  isEditMode = false;
  editingRecipeId: number | null = null;
  isSubmitting = false;
  isUploadingMedia = false;

  availableIngredients: Ingredient[] = [];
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
    mealType: ['ručak', [Validators.required]],
    dishType: ['glavno jelo', [Validators.required]],
    dietType: ['mrsna', [Validators.required]],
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
      this.cdr.markForCheck();
    });
    this.recipeService.getDishTypes().subscribe((items) => {
      this.dishTypes = items;
      this.cdr.markForCheck();
    });
    this.recipeService.getDietTypes().subscribe((items) => {
      this.dietTypes = items;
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
      mealType: recipe.mealType,
      dishType: recipe.dishType,
      dietType: recipe.dietType,
      defaultPortions: recipe.defaultPortions,
      totalDurationMinutes: recipe.totalDurationMinutes,
      country: recipe.country ?? '',
      region: recipe.region ?? '',
      city: recipe.city ?? '',
      originLatitude: recipe.originLatitude ?? null,
      originLongitude: recipe.originLongitude ?? null
    });

    this.ingredientItemsArray.clear();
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

  addIngredientRow(ingredientId: number | null = null, quantity: number | null = null, unit = 'gram'): void {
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
  }

  removeIngredientRow(index: number): void {
    if (this.ingredientItemsArray.length > 1) {
      this.ingredientItemsArray.removeAt(index);
    }
  }

  getIngredientById(id: number | null): Ingredient | undefined {
    if (!id) return undefined;
    return this.availableIngredients.find((i) => i.id === id);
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

  addStepRow(existing?: PreparationStep): void {
    const nextOrder = this.stepsArray.length + 1;
    const stepGroup = this.fb.group(
      {
        stepOrder: [existing?.stepOrder ?? nextOrder, [Validators.required, Validators.min(1)]],
        title: [existing?.title ?? '', [Validators.required, Validators.maxLength(150)]],
        description: [existing?.description ?? '', [Validators.required, Validators.maxLength(2000)]],
        preparationType: [
          (existing?.preparationType as PreparationType) ?? PreparationType.KUVANJE,
          [Validators.required]
        ],
        durationMinutes: [existing?.durationMinutes ?? (null as number | null), [Validators.min(1)]],
        imageUrls: [existing?.imageUrls ?? ([] as string[])]
      },
      { validators: [conditionalDurationValidator()] }
    );

    stepGroup.get('preparationType')?.valueChanges.subscribe(() => {
      stepGroup.updateValueAndValidity({ emitEvent: false });
    });

    this.stepsArray.push(stepGroup);
  }

  removeStepRow(index: number): void {
    if (this.stepsArray.length > 1) {
      this.stepsArray.removeAt(index);
      this.stepsArray.controls.forEach((ctrl, idx) => {
        ctrl.patchValue({ stepOrder: idx + 1 }, { emitEvent: false });
      });
    }
  }

  isStepDurationRequired(stepGroup: AbstractControl): boolean {
    const type = stepGroup.get('preparationType')?.value as PreparationType | undefined;
    return type !== PreparationType.BEZ_TERMICKE_OBRADE && type !== PreparationType.OSTALO;
  }

  onMainImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.isUploadingMedia = true;
    this.recipeService.uploadMedia(file).subscribe({
      next: (res) => {
        const fullUrl = res.url.startsWith('/uploads/')
          ? `http://localhost:8080${res.url}`
          : res.url;
        this.mediaForm.patchValue({ mainImageUrl: fullUrl });
        this.isUploadingMedia = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.isUploadingMedia = false;
        this.snackBar.open('Greška pri otpremanju glavne slike.', 'Zatvori', { duration: 3500 });
        this.cdr.markForCheck();
      }
    });
  }

  onAdditionalImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.isUploadingMedia = true;
    this.recipeService.uploadMedia(file).subscribe({
      next: (res) => {
        const fullUrl = res.url.startsWith('/uploads/')
          ? `http://localhost:8080${res.url}`
          : res.url;
        const current = this.mediaForm.controls.additionalImages.value;
        this.mediaForm.patchValue({ additionalImages: [...current, fullUrl] });
        this.isUploadingMedia = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.isUploadingMedia = false;
        this.snackBar.open('Greška pri otpremanju dodatne slike.', 'Zatvori', { duration: 3500 });
        this.cdr.markForCheck();
      }
    });
  }

  removeAdditionalImage(index: number): void {
    const updated = this.mediaForm.controls.additionalImages.value.filter((_, idx) => idx !== index);
    this.mediaForm.patchValue({ additionalImages: updated });
  }

  onVideoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.isUploadingMedia = true;
    this.recipeService.uploadMedia(file).subscribe({
      next: (res) => {
        const fullUrl = res.url.startsWith('/uploads/')
          ? `http://localhost:8080${res.url}`
          : res.url;
        this.mediaForm.patchValue({ videoUrl: fullUrl });
        this.isUploadingMedia = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.isUploadingMedia = false;
        this.snackBar.open('Greška pri otpremanju videa.', 'Zatvori', { duration: 3500 });
        this.cdr.markForCheck();
      }
    });
  }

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
      return;
    }

    const basic = this.basicInfoForm.getRawValue();
    const media = this.mediaForm.getRawValue();

    const ingredients: RecipeIngredient[] = this.ingredientItemsArray.controls.map((ctrl) => ({
      ingredientId: Number(ctrl.get('ingredientId')?.value),
      quantity: (ctrl.get('quantity')?.value as number | null) ?? null,
      unit: String(ctrl.get('unit')?.value ?? 'gram')
    }));

    const steps: PreparationStep[] = this.stepsArray.controls.map((ctrl, idx) => ({
      stepOrder: idx + 1,
      title: String(ctrl.get('title')?.value ?? '').trim(),
      description: String(ctrl.get('description')?.value ?? '').trim(),
      preparationType: ctrl.get('preparationType')?.value as PreparationType,
      durationMinutes: (ctrl.get('durationMinutes')?.value as number | null) ?? null,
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
        const msg = err?.error?.message ?? 'Greška prilikom čuvanja recepta.';
        this.snackBar.open(msg, 'Zatvori', { duration: 4000 });
        this.cdr.markForCheck();
      }
    });
  }
}
