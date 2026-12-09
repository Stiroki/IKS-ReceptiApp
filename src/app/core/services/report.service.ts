import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  CreateReportRequest,
  Report,
  ResolveReportRequest
} from '../models/report.model';

@Injectable({
  providedIn: 'root'
})
export class ReportService {
  private readonly API_URL = 'http://localhost:8080/api';
  private readonly http = inject(HttpClient);

  createReport(payload: CreateReportRequest): Observable<Report> {
    return this.http.post<Report>(`${this.API_URL}/reports`, payload);
  }

  getMyReports(): Observable<Report[]> {
    return this.http.get<Report[]>(`${this.API_URL}/reports/my`);
  }

  withdrawReport(reportId: number): Observable<Report> {
    return this.http.put<Report>(`${this.API_URL}/reports/${reportId}/withdraw`, {});
  }

  getAllReports(status?: string): Observable<Report[]> {
    let params = new HttpParams();
    if (status && status.trim().length > 0) {
      params = params.set('status', status.trim());
    }
    return this.http.get<Report[]>(`${this.API_URL}/admin/reports`, { params });
  }

  resolveReport(
    reportId: number,
    status: 'PRIHVACENA' | 'ODBIJENA',
    rejectionReason?: string
  ): Observable<Report> {
    const body: ResolveReportRequest = {
      status,
      ...(rejectionReason ? { rejectionReason: rejectionReason.trim() } : {})
    };
    return this.http.put<Report>(`${this.API_URL}/admin/reports/${reportId}/resolve`, body);
  }
}
