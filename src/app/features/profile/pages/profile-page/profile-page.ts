import { ChangeDetectorRef, Component, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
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
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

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
        const routeParam = params.get('username') ?? params.get('id');
        const targetUsername = routeParam ?? currentUser?.username;
        if (!targetUsername) {
          this.profileUser = null;
          this.isOwnProfile = false;
          this.cdr.markForCheck();
          return;
        }

        const found = this.userService.getUserByUsername(targetUsername) ?? currentUser;
        if (!found) {
          this.profileUser = null;
          this.isOwnProfile = false;
          this.cdr.markForCheck();
          return;
        }

        this.profileUser = found;
        this.isOwnProfile = Boolean(currentUser && found.username === currentUser.username);
        this.isEditing = false;

        this.editForm.patchValue({
          region: found.region ?? '',
          bio: found.bio ?? ''
        });

        if (this.isBrowser) {
          this.loadUserRecipes(found.id);
        }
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
        const msg =
          err?.error?.detail ??
          err?.error?.message ??
          err?.error?.title ??
          'Greška pri učitavanju recepata korisnika.';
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
    if (!this.isOwnProfile) return;
    this.router.navigate(['/recipes/new']);
  }

  onEditRecipe(recipe: Recipe): void {
    if (!this.isOwnProfile) return;
    this.router.navigate(['/recipes/edit', recipe.id]);
  }

  onDeleteRecipe(recipe: Recipe): void {
    if (!this.isOwnProfile) return;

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
          const message =
            err?.error?.detail ??
            err?.error?.message ??
            err?.error?.title ??
            'Greška prilikom brisanja recepta.';
          this.snackBar.open(message, 'Zatvori', { duration: 4000 });
          this.cdr.markForCheck();
        }
      });
    });
  }
}
