import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../../shared/modules/shared.module';
import { CommonLayoutComponent } from '../../../shared/layouts/common-layout.component';
import { FifaPlayerDetailsComponent } from './fifa-player-details.component';

/**
 * The player page, `/player/:id`, in its own lazy chunk. It lives outside
 * `/fifa`, so it cannot ride on `FifaModule`. The root route carries the
 * `:id` (a bare `/player` then falls to the 404 without loading this chunk)
 * and the empty-path routes here inherit it; `/player/me` stays in the root
 * router and is matched first.
 */
const routes: Routes = [
  {
    path: '',
    component: CommonLayoutComponent,
    children: [{ path: '', component: FifaPlayerDetailsComponent }],
  },
];

@NgModule({
  declarations: [FifaPlayerDetailsComponent],
  imports: [RouterModule.forChild(routes), SharedModule],
})
export class PlayerModule {}
