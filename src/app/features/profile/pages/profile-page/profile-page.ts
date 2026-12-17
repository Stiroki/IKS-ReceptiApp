import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { combineLatest } from 'rxjs';
import { User } from '../../../../core/models/user.model';
import { Recipe } from '../../../../core/models/recipe.model';
import { UserService } from '../../../../core/services/user.service';
import { RecipeService } from '../../../../core/services/recipe.service';
import { ConfirmDialog } from '../../../../shared/components/confirm-dialog/confirm-dialog';

@Component({
  selector: 'app-profile-page',
  standalone: false,
  templateUrl: './profile-page.html',
  styleUrl: './profile-page.css'
})
export class ProfilePage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly userService = inject(UserService);
  private readonly recipeService = inject(RecipeService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly cdr = inject(ChangeDetectorRef);

  profileUser: User | null = null;
  isOwnProfile = false;
  isEditing = false;
  userRecipes: Recipe[] = [];
  isLoadingRecipes = false;

  readonly editForm = this.fb.nonNullable.group({
    region: ['', [Validators.maxLength(120)]],
    bio: ['', [Validators.maxLength(500)]]
  });

  ngOnInit(): void {
    combineLatest([this.route.paramMap, this.userService.getCurrentUser()]).subscribe(
      ([params, currentUser]) => {
        const usernameParam = params.get('username');
        const targetUsername = usernameParam ?? currentUser.username;
        const found = this.userService.getUserByUsername(targetUsername) ?? currentUser;

        this.profileUser = found;
        this.isOwnProfile = found.username === currentUser.username;
        this.isEditing = false;

        this.editForm.patchValue({
          region: found.region ?? '',
          bio: found.bio ?? ''
        });

        this.loadUserRecipes(found.id);
        this.cdr.markForCheck();
      }
    );
  }

  private loadUserRecipes(userId: number): void {
    this.isLoadingRecipes = true;
    this.recipeService.getUserRecipes(userId).subscribe({
      next: (recipes) => {
        this.userRecipes = recipes;
        this.isLoadingRecipes = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.userRecipes = [];
        this.isLoadingRecipes = false;
        const msg = err?.error?.message ?? 'Greška pri učitavanju recepata korisnika.';
        this.snackBar.open(msg, 'Zatvori', { duration: 3500 });
        this.cdr.markForCheck();
      }
    });
  }

  toggleEdit(): void {
    if (!this.isOwnProfile || !this.profileUser) return;
    this.isEditing = !this.isEditing;
    if (this.isEditing) {
      this.editForm.patchValue({
        region: this.profileUser.region ?? '',
        bio: this.profileUser.bio ?? ''
      });
    }
    this.cdr.markForCheck();
  }

  saveProfile(): void {
    if (!this.isOwnProfile || !this.profileUser || this.editForm.invalid) return;
    const { region, bio } = this.editForm.getRawValue();
    this.userService.updateProfile(this.profileUser.id, { region, bio });
    this.isEditing = false;
    this.snackBar.open('Profil je uspešno ažuriran.', 'Zatvori', { duration: 3000 });
    this.cdr.markForCheck();
  }

  onAvatarFilesSelected(files: File[]): void {
    if (!this.isOwnProfile || !this.profileUser || files.length === 0) return;
    this.userService.uploadAvatar(this.profileUser.username, files[0]);
    this.snackBar.open('Profilna slika je ažurirana.', 'Zatvori', { duration: 3000 });
    this.cdr.markForCheck();
  }

  onCreateRecipe(): void {
    this.router.navigate(['/recipes/new']);
  }

  onEditRecipe(recipe: Recipe): void {
    this.router.navigate(['/recipes/edit', recipe.id]);
  }

  onDeleteRecipe(recipe: Recipe): void {
    const dialogRef = this.dialog.open(ConfirmDialog, {
      data: {
        title: 'Brisanje recepta',
        message: `Da li ste sigurni da želite da trajno obrišete recept "${recipe.title}"?`,
        confirmText: 'Obriši',
        cancelText: 'Otkaži'
      }
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (!confirmed) return;

      this.recipeService.deleteRecipe(recipe.id).subscribe({
        next: () => {
          this.userRecipes = this.userRecipes.filter((r) => r.id !== recipe.id);
          this.snackBar.open('Recept je uspešno obrisan.', 'Zatvori', { duration: 3000 });
          this.cdr.markForCheck();
        },
        error: (err) => {
          const message = err?.error?.message ?? 'Greška prilikom brisanja recepta.';
          this.snackBar.open(message, 'Zatvori', { duration: 4000 });
          this.cdr.markForCheck();
        }
      });
    });
  }
}
