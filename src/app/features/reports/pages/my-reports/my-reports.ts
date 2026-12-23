import { ChangeDetectorRef, Component, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Report, ReportStatus, ReportTargetType } from '../../../../core/models/report.model';
import { ReportService } from '../../../../core/services/report.service';
import { UserService } from '../../../../core/services/user.service';
import { ConfirmDialog } from '../../../../shared/components/confirm-dialog/confirm-dialog';

@Component({
  selector: 'app-my-reports',
  standalone: false,
  templateUrl: './my-reports.html',
  styleUrl: './my-reports.css'
})
export class MyReports implements OnInit {
  private readonly reportService = inject(ReportService);
  private readonly userService = inject(UserService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  reports: Report[] = [];
  isLoading = false;
  withdrawingId: number | null = null;

  readonly displayedColumns: string[] = [
    'id',
    'targetType',
    'reason',
    'status',
    'rejectionReason',
    'createdAt',
    'actions'
  ];

  ngOnInit(): void {
    if (!this.isBrowser || !this.userService.currentUserValue) return;
    this.loadReports();
  }

  loadReports(): void {
    if (!this.isBrowser || !this.userService.currentUserValue) return;
    this.isLoading = true;
    this.reportService.getMyReports().subscribe({
      next: (data) => {
        this.reports = data;
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isLoading = false;
        const msg =
          err?.error?.detail ??
          err?.error?.message ??
          err?.error?.title ??
          'Greška pri učitavanju vaših prijava.';
        this.snackBar.open(msg, 'Zatvori', { duration: 3500 });
        this.cdr.markForCheck();
      }
    });
  }

  getTargetLabel(type: ReportTargetType): string {
    switch (type) {
      case 'RECIPE':
        return 'Recept';
      case 'COMMENT':
        return 'Komentar';
      case 'IMAGE':
        return 'Slika';
      default:
        return String(type);
    }
  }

  getStatusLabel(status: ReportStatus): string {
    switch (status) {
      case 'NOVA':
        return 'Nova';
      case 'PRIHVACENA':
        return 'Prihvaćena';
      case 'ODBIJENA':
        return 'Odbijena';
      case 'POVUCENA':
        return 'Povučena';
      default:
        return String(status);
    }
  }

  onWithdraw(report: Report): void {
    if (report.status !== 'NOVA' || this.withdrawingId !== null) return;

    const dialogRef = this.dialog.open(ConfirmDialog, {
      data: {
        title: 'Povlačenje prijave',
        message: `Da li ste sigurni da želite da povučete prijavu #${report.id}?`,
        confirmText: 'Povuci prijavu',
        cancelText: 'Otkaži'
      }
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (!confirmed) return;

      this.withdrawingId = report.id;
      this.reportService.withdrawReport(report.id).subscribe({
        next: (updated) => {
          this.reports = this.reports.map((r) => (r.id === updated.id ? updated : r));
          this.withdrawingId = null;
          this.snackBar.open('Prijava je uspešno povučena.', 'Zatvori', { duration: 3000 });
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.withdrawingId = null;
          const msg =
            err?.error?.detail ??
            err?.error?.message ??
            err?.error?.title ??
            'Nije moguće povući prijavu.';
          this.snackBar.open(msg, 'Zatvori', { duration: 3500 });
          this.cdr.markForCheck();
        }
      });
    });
  }
}
