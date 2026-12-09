import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  confirmLabel?: string;
  cancelLabel?: string;
}

@Component({
  selector: 'app-confirm-dialog',
  standalone: false,
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <mat-dialog-content class="confirm-dialog-body">
      <p>{{ data.message }}</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="onCancel()">
        {{ data.cancelText || data.cancelLabel || 'Otkaži' }}
      </button>
      <button mat-flat-button color="warn" type="button" (click)="onConfirm()">
        {{ data.confirmText || data.confirmLabel || 'Potvrdi' }}
      </button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      .confirm-dialog-body {
        min-width: 300px;
        padding-top: 8px;
        color: #374151;
      }
    `
  ]
})
export class ConfirmDialog {
  readonly data = inject<ConfirmDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<ConfirmDialog>);

  onCancel(): void {
    this.dialogRef.close(false);
  }

  onConfirm(): void {
    this.dialogRef.close(true);
  }
}
