import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RecipeService } from '../../../../core/services/recipe.service';
import { UserService } from '../../../../core/services/user.service';
import {
  PREPARATION_TYPE_LABELS,
  PreparationType,
  Recipe
} from '../../../../core/models/recipe.model';
import { ReportTargetType } from '../../../../core/models/report.model';
import { ConfirmDialog } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { ReportDialogComponent } from '../../../../shared/components/report-dialog/report-dialog';

@Component({
  selector: 'app-recipe-detail',
  standalone: false,
  templateUrl: './recipe-detail.html',
  styleUrl: './recipe-detail.css'
})
export class RecipeDetail implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly recipeService = inject(RecipeService);
  private readonly userService = inject(UserService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly cdr = inject(ChangeDetectorRef);

  recipe?: Recipe;
  isOwner = false;
  isLoading = false;

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = Number(params.get('id'));
      if (!id) return;

      const cached = this.recipeService.getRecipeById(id);
      if (cached) {
        this.setRecipe(cached);
      }

      this.isLoading = !cached;
      this.recipeService.fetchRecipeById(id).subscribe({
        next: (loaded) => {
          this.setRecipe(loaded);
          this.isLoading = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.isLoading = false;
          this.cdr.markForCheck();
        }
      });
    });
  }

  private setRecipe(recipe: Recipe): void {
    this.recipe = recipe;
    this.isOwner = recipe.authorId === this.userService.currentUserValue.id;
  }

  getPreparationTypeLabel(type: string): string {
    return PREPARATION_TYPE_LABELS[type as PreparationType] ?? type;
  }

  formatOrigin(recipe: Recipe): string {
    return [recipe.city, recipe.region, recipe.country].filter(Boolean).join(', ');
  }

  openReportDialog(targetType: ReportTargetType, targetId: number, targetTitle?: string): void {
    this.dialog.open(ReportDialogComponent, {
      data: {
        targetType,
        targetId,
        targetTitle
      }
    });
  }

  editRecipe(): void {
    if (!this.recipe) return;
    this.router.navigate(['/recipes/edit', this.recipe.id]);
  }

  deleteRecipe(): void {
    if (!this.recipe) return;
    const dialogRef = this.dialog.open(ConfirmDialog, {
      data: {
        title: 'Potvrda brisanja recepta',
        message: `Da li ste sigurni da želite da obrišete recept "${this.recipe.title}"?`,
        confirmText: 'Obriši',
        cancelText: 'Otkaži'
      }
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed && this.recipe) {
        this.recipeService.deleteRecipe(this.recipe.id).subscribe({
          next: () => {
            this.snackBar.open('Recept je uspešno obrisan.', 'Zatvori', { duration: 3000 });
            this.router.navigate(['/profile', this.userService.currentUserValue.username]);
          },
          error: (err) => {
            const msg = err?.error?.message ?? 'Greška prilikom brisanja recepta.';
            this.snackBar.open(msg, 'Zatvori', { duration: 4000 });
          }
        });
      }
    });
  }
}
