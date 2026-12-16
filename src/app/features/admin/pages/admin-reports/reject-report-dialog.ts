import { Component, inject } from '@angular/core';
import { AbstractControl, FormBuilder, ValidationErrors, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

export interface RejectReportDialogData {
  reportId: number;
}

function requiredTrimmedValidator(control: AbstractControl): ValidationErrors | null {
  const val = String(control.value ?? '').trim();
  return val.length > 0 ? null : { emptyText: true };
}

@Component({
  selector: 'app-reject-report-dialog',
  standalone: false,
  templateUrl: './reject-report-dialog.html',
  styleUrl: './reject-report-dialog.css'
})
export class RejectReportDialog {
  readonly data = inject<RejectReportDialogData>(MAT_DIALOG_DATA);
  private readonly fb = inject(FormBuilder);
  private readonly dialogRef = inject(MatDialogRef<RejectReportDialog>);

  readonly rejectForm = this.fb.nonNullable.group({
    rejectionReason: ['', [Validators.required, requiredTrimmedValidator, Validators.maxLength(1000)]]
  });

  onCancel(): void {
    this.dialogRef.close(null);
  }

  onConfirm(): void {
    if (this.rejectForm.invalid) {
      this.rejectForm.markAllAsTouched();
      return;
    }
    this.dialogRef.close(this.rejectForm.controls.rejectionReason.value.trim());
  }
}
