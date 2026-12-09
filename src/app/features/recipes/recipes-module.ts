// src/app/features/recipes/recipes-module.ts
import { NgModule } from '@angular/core';
import { MatStepperModule } from '@angular/material/stepper';
import { MatSelectModule } from '@angular/material/select';
import { SharedModule } from '../../shared/shared-module';
import { RecipesRoutingModule } from './recipes-routing-module';
import { RecipeForm } from './pages/recipe-form/recipe-form';
import { RecipeDetail } from './pages/recipe-detail/recipe-detail';

@NgModule({
  declarations: [RecipeForm, RecipeDetail],
  imports: [
    SharedModule,
    MatStepperModule,
    MatSelectModule,
    RecipesRoutingModule
  ]
})
export class RecipesModule {}
