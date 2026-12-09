import { Component, inject } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ReportTargetType } from '../../../core/models/report.model';
import { ReportService } from '../../../core/services/report.service';

export interface ReportDialogData {
  targetType: ReportTargetType;
  targetId: number;
  targetTitle?: string;
}

@Component({
  selector: 'app-report-dialog',
  standalone: false,
  templateUrl: './report-dialog.html',
  styleUrl: './report-dialog.css'
})
export class ReportDialogComponent {
  readonly data = inject<ReportDialogData>(MAT_DIALOG_DATA);
  private readonly fb = inject(FormBuilder);
  private readonly reportService = inject(ReportService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialogRef = inject(MatDialogRef<ReportDialogComponent>);

  isSubmitting = false;
  errorMessage = '';

  readonly reportForm = this.fb.nonNullable.group({
    reason: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(1000)]]
  });

  get targetTypeLabel(): string {
    switch (this.data.targetType) {
      case 'RECIPE':
        return 'recept';
      case 'COMMENT':
        return 'komentar';
      case 'IMAGE':
        return 'sliku';
    }
  }

  onCancel(): void {
    this.dialogRef.close(false);
  }

  onSubmit(): void {
    if (this.reportForm.invalid || this.isSubmitting) {
      this.reportForm.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;
    this.errorMessage = '';

    this.reportService
      .createReport({
        targetType: this.data.targetType,
        targetId: this.data.targetId,
        reason: this.reportForm.controls.reason.value.trim()
      })
      .subscribe({
        next: () => {
          this.isSubmitting = false;
          this.snackBar.open('Prijava je uspešno poslata na pregled.', 'Zatvori', {
            duration: 3500
          });
          this.dialogRef.close(true);
        },
        error: (err) => {
          this.isSubmitting = false;
          this.errorMessage =
            err?.error?.message ?? 'Došlo je do greške prilikom slanja prijave.';
        }
      });
  }
}
