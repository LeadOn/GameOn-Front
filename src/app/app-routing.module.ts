import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { CommonLayoutComponent } from './shared/layouts/common-layout.component';
import { canActivateAuthRole } from './core/guards/auth.guard';
import { HomeComponent } from './routes/home/home.component';
import { ProfilePageComponent } from './routes/profile/profile.component';
import { NotFoundComponent } from './routes/not-found/not-found.component';
import { ChangelogPageComponent } from './routes/changelog/changelog.component';

export const routes: Routes = [
  {
    path: '',
    component: CommonLayoutComponent,
    children: [
      {
        path: '',
        component: HomeComponent,
      },
      {
        path: 'home',
        component: HomeComponent,
      },
      {
        path: 'player/me',
        component: ProfilePageComponent,
        canActivate: [canActivateAuthRole],
        data: { role: 'default-roles-gameon' },
      },
      {
        path: 'changelog',
        component: ChangelogPageComponent,
      },
    ],
  },
  {
    path: 'player/:id',
    loadChildren: () =>
      import('./routes/fifa/player/player.module').then((m) => m.PlayerModule),
  },
  {
    path: 'fifa',
    loadChildren: () =>
      import('./routes/fifa/fifa.module').then((m) => m.FifaModule),
  },
  {
    path: 'admin',
    loadChildren: () =>
      import('./admin/admin.module').then((m) => m.AdminModule),
  },
  {
    path: '**',
    component: CommonLayoutComponent,
    children: [
      {
        path: '**',
        component: NotFoundComponent,
      },
    ],
  },
];

@NgModule({
  imports: [
    RouterModule.forRoot(routes, {
      // A new page starts at the top; back / forward restore the position.
      scrollPositionRestoration: 'enabled',
    }),
  ],
  exports: [RouterModule],
})
export class AppRoutingModule {}
