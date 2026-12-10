import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { RouterModule } from '@angular/router';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { SafePipe } from '../../core/pipes/safe.pipe';
import { ThemeToggleComponent } from '../components/theme-toggle/theme-toggle.component';
import { GameRowComponent } from '../components/game-row/game-row.component';

@NgModule({
  declarations: [
    /* Pipes */
    SafePipe,

    /* FIFA related components */
    GameRowComponent,

    /* Components */
    ThemeToggleComponent,
  ],
  imports: [
    CommonModule,
    FontAwesomeModule,
    RouterModule,
    FormsModule,
    ReactiveFormsModule,
  ],
  exports: [
    /* Modules */
    CommonModule,
    RouterModule,
    FormsModule,
    ReactiveFormsModule,
    FontAwesomeModule,

    /* Pipes */
    SafePipe,

    /* FIFA related components */
    GameRowComponent,

    /* Other components */
    ThemeToggleComponent,
  ],
})
export class SharedModule {}
