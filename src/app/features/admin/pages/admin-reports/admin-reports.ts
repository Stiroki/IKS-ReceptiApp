import { ChangeDetectorRef, Component, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Report, ReportStatus, ReportTargetType } from '../../../../core/models/report.model';
import { ReportService } from '../../../../core/services/report.service';
import { UserService } from '../../../../core/services/user.service';
import { ConfirmDialog } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { RejectReportDialog } from './reject-report-dialog';

export type AdminReportStatusFilter = 'SVE' | ReportStatus;

@Component({
  selector: 'app-admin-reports',
  standalone: false,
  templateUrl: './admin-reports.html',
  styleUrl: './admin-reports.css'
})
export class AdminReports implements OnInit {
  private readonly reportService = inject(ReportService);
  private readonly userService = inject(UserService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  reports: Report[] = [];
  selectedStatus: AdminReportStatusFilter = 'NOVA';
  isLoading = false;
  processingId: number | null = null;
  expandedReportId: number | null = null;

  readonly statusFilters: { value: AdminReportStatusFilter; label: string }[] = [
    { value: 'SVE', label: 'Sve prijave' },
    { value: 'NOVA', label: 'Nove' },
    { value: 'PRIHVACENA', label: 'Prihvaćene' },
    { value: 'ODBIJENA', label: 'Odbijene' },
    { value: 'POVUCENA', label: 'Povučene' }
  ];

  readonly displayedColumns: string[] = [
    'id',
    'targetType',
    'reporterUsername',
    'reason',
    'status',
    'createdAt',
    'actions'
  ];

  private isAdmin(): boolean {
    const role = String(this.userService.currentUserValue?.role ?? '').toUpperCase();
    return role === 'ADMIN' || role === 'ROLE_ADMIN';
  }

  ngOnInit(): void {
    if (!this.isBrowser || !this.isAdmin()) return;
    this.loadReports();
  }

  onStatusFilterChange(status: AdminReportStatusFilter): void {
    this.selectedStatus = status;
    this.expandedReportId = null;
    this.loadReports();
  }

  loadReports(): void {
    if (!this.isBrowser || !this.isAdmin()) return;
    this.isLoading = true;
    const queryStatus = this.selectedStatus === 'SVE' ? undefined : this.selectedStatus;

    this.reportService.getAllReports(queryStatus).subscribe({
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
          'Greška pri učitavanju prijava za moderaciju.';
        this.snackBar.open(msg, 'Zatvori', { duration: 3500 });
        this.cdr.markForCheck();
      }
    });
  }

  toggleDetails(report: Report): void {
    this.expandedReportId = this.expandedReportId === report.id ? null : report.id;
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

  onAcceptReport(report: Report): void {
    if (report.status !== 'NOVA' || this.processingId !== null) return;

    const dialogRef = this.dialog.open(ConfirmDialog, {
      data: {
        title: 'Prihvatanje prijave',
        message: `Da li ste sigurni da želite da prihvatite prijavu #${report.id} i uklonite prijavljeni sadržaj?`,
        confirmText: 'Prihvati i ukloni sadržaj',
        cancelText: 'Otkaži'
      }
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (!confirmed) return;

      this.processingId = report.id;
      this.reportService.resolveReport(report.id, 'PRIHVACENA').subscribe({
        next: (updated) => {
          this.applyResolvedReport(updated);
          this.processingId = null;
          this.snackBar.open('Prijava je prihvaćena, a prijavljeni sadržaj uklonjen.', 'Zatvori', {
            duration: 3500
          });
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.processingId = null;
          const msg =
            err?.error?.detail ??
            err?.error?.message ??
            err?.error?.title ??
            'Greška prilikom prihvatanja prijave.';
          this.snackBar.open(msg, 'Zatvori', { duration: 4000 });
          this.cdr.markForCheck();
        }
      });
    });
  }

  onRejectReport(report: Report): void {
    if (report.status !== 'NOVA' || this.processingId !== null) return;

    const dialogRef = this.dialog.open(RejectReportDialog, {
      data: { reportId: report.id }
    });

    dialogRef.afterClosed().subscribe((rejectionReason: string | null) => {
      if (!rejectionReason) return;

      this.processingId = report.id;
      this.reportService.resolveReport(report.id, 'ODBIJENA', rejectionReason).subscribe({
        next: (updated) => {
          this.applyResolvedReport(updated);
          this.processingId = null;
          this.snackBar.open('Prijava je odbijena uz zabeleženo obrazloženje.', 'Zatvori', {
            duration: 3500
          });
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.processingId = null;
          const msg =
            err?.error?.detail ??
            err?.error?.message ??
            err?.error?.title ??
            'Greška prilikom odbijanja prijave.';
          this.snackBar.open(msg, 'Zatvori', { duration: 4000 });
          this.cdr.markForCheck();
        }
      });
    });
  }

  private applyResolvedReport(updated: Report): void {
    if (this.selectedStatus !== 'SVE' && updated.status !== this.selectedStatus) {
      this.reports = this.reports.filter((r) => r.id !== updated.id);
      if (this.expandedReportId === updated.id) {
        this.expandedReportId = null;
      }
    } else {
      this.reports = this.reports.map((r) => (r.id === updated.id ? updated : r));
    }
  }
}
