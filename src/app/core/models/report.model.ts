export type ReportTargetType = 'RECIPE' | 'COMMENT' | 'IMAGE';

export type ReportStatus = 'NOVA' | 'PRIHVACENA' | 'ODBIJENA' | 'POVUCENA';

export interface Report {
  id: number;
  targetType: ReportTargetType;
  targetId: number;
  reason: string;
  reporterId: number;
  reporterUsername: string;
  status: ReportStatus;
  rejectionReason?: string | null;
  createdAt: string;
}

export interface CreateReportRequest {
  targetType: ReportTargetType;
  targetId: number;
  reason: string;
}

export interface ResolveReportRequest {
  status: 'PRIHVACENA' | 'ODBIJENA';
  rejectionReason?: string;
}
