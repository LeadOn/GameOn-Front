import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { ArrowBtnComponent } from '../components/arrow-btn/arrow-btn.component';
import { LoadingSpinnerComponent } from '../components/loading-spinner/loading-spinner.component';
import { RouterModule } from '@angular/router';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { SuccessAlertComponent } from '../components/success-alert/success-alert.component';
import { CommonPageHeaderComponent } from '../components/common-page-header/common-page-header.component';
import { LoadingSpinnerTinyComponent } from '../components/loading-spinner-tiny/loading-spinner-tiny.component';
import { ChangelogCardComponent } from '../components/changelog-card/changelog-card.component';
import { FeedbackModalComponent } from '../components/feedback-modal/feedback-modal.component';
import { SafePipe } from '../../core/pipes/safe.pipe';
import { FifaGameHistoryCardComponent } from '../../routes/fifa/components/fifa-game-history-card/fifa-game-history-card.component';
import { ThemeToggleComponent } from '../components/theme-toggle/theme-toggle.component';
import { GameRowComponent } from '../components/game-row/game-row.component';

@NgModule({
  declarations: [
    /* Pipes */
    SafePipe,

    /* FIFA related components */
    FifaGameHistoryCardComponent,
    GameRowComponent,

    /* Components */
    ArrowBtnComponent,
    LoadingSpinnerComponent,
    SuccessAlertComponent,
    CommonPageHeaderComponent,
    LoadingSpinnerTinyComponent,
    ChangelogCardComponent,
    FeedbackModalComponent,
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
    FifaGameHistoryCardComponent,
    GameRowComponent,

    /* Other components */
    ArrowBtnComponent,
    LoadingSpinnerComponent,
    SuccessAlertComponent,
    CommonPageHeaderComponent,
    LoadingSpinnerTinyComponent,
    ChangelogCardComponent,
    FeedbackModalComponent,
    ThemeToggleComponent,
  ],
})
export class SharedModule {}
