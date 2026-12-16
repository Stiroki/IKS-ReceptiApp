import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { CatalogManagement } from './pages/catalog-management/catalog-management';
import {AdminReports} from './pages/admin-reports/admin-reports';

const routes: Routes = [
  { path: '', component: CatalogManagement },
  { path: 'reports', component: AdminReports }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class AdminRoutingModule {}
