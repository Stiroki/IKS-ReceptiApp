import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBarModule } from '@angular/material/snack-bar';

import { RecipeCard } from './components/recipe-card/recipe-card';
import { IngredientPicker } from './components/ingredient-picker/ingredient-picker';
import { ConfirmDialog } from './components/confirm-dialog/confirm-dialog';
import { DragDropUpload } from './components/drag-drop-upload/drag-drop-upload';
import { ReportDialogComponent } from './components/report-dialog/report-dialog';

@NgModule({
  declarations: [
    RecipeCard,
    IngredientPicker,
    ConfirmDialog,
    DragDropUpload,
    ReportDialogComponent
  ],
  imports: [
    CommonModule,
    RouterModule,
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSnackBarModule
  ],
  exports: [
    CommonModule,
    RouterModule,
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSnackBarModule,
    RecipeCard,
    IngredientPicker,
    ConfirmDialog,
    DragDropUpload,
    ReportDialogComponent
  ]
})
export class SharedModule {}
