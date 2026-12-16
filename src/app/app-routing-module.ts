import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

const routes: Routes = [
  {
    path: '',
    loadChildren: () => import('./features/home/home-module').then((m) => m.HomeModule)
  },
  {
    path: 'search',
    loadChildren: () => import('./features/search/search-module').then((m) => m.SearchModule)
  },
  {
    path: 'recipes',
    loadChildren: () => import('./features/recipes/recipes-module').then((m) => m.RecipesModule)
  },
  {
    path: 'profile',
    loadChildren: () => import('./features/profile/profile-module').then((m) => m.ProfileModule)
  },
  {
    path: 'my-reports',
    loadChildren: () => import('./features/reports/reports-module').then((m) => m.ReportsModule)
  },
  {
    path: 'admin',
    loadChildren: () => import('./features/admin/admin-module').then((m) => m.AdminModule)
  },
  {
    path: 'notifications',
    loadChildren: () =>
      import('./features/notifications/notifications-module').then((m) => m.NotificationsModule)
  },
  {
    path: 'shopping-list',
    loadChildren: () =>
      import('./features/shopping-list/shopping-list-module').then((m) => m.ShoppingListModule)
  },
  {
    path: 'pantry',
    loadChildren: () => import('./features/pantry/pantry-module').then((m) => m.PantryModule)
  },
  {
    path: 'map',
    loadChildren: () => import('./features/map/map-module').then((m) => m.MapModule)
  },
  { path: '**', redirectTo: '' }
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule {}
