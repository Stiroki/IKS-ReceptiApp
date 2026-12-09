// src/app/features/reports/reports-module.ts
import { NgModule } from '@angular/core';
import { MatTableModule } from '@angular/material/table';
import { SharedModule } from '../../shared/shared-module';
import { ReportsRoutingModule } from './reports-routing-module';
import { MyReports } from './pages/my-reports/my-reports';

@NgModule({
  declarations: [MyReports],
  imports: [
    SharedModule,
    MatTableModule,
    ReportsRoutingModule
  ]
})
export class ReportsModule {}
