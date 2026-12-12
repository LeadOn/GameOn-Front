import { NgModule, LOCALE_ID, isDevMode } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';
import { BrowserModule } from '@angular/platform-browser';
import {
  AutoRefreshTokenService,
  createInterceptorCondition,
  INCLUDE_BEARER_TOKEN_INTERCEPTOR_CONFIG,
  IncludeBearerTokenCondition,
  includeBearerTokenInterceptor,
  provideKeycloak,
  UserActivityService,
  withAutoRefreshToken,
} from 'keycloak-angular';
import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { environment } from '../environments/environment';
import { SharedModule } from './shared/modules/shared.module';
import { CommonLayoutComponent } from './shared/layouts/common-layout.component';
import {
  provideHttpClient,
  withInterceptors,
  withXhr,
} from '@angular/common/http';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { StoreModule } from '@ngrx/store';

import { ClipboardModule } from '@angular/cdk/clipboard';
import {
  playerReducer,
  playerStatsReducer,
} from './core/store/reducers/player.reducer';
import { HomeComponent } from './routes/home/home.component';
import { HomeHeaderComponent } from './routes/home/components/header/home-header.component';
import { HomeLastMatchComponent } from './routes/home/components/last-match/home-last-match.component';
import { HomeToPlayComponent } from './routes/home/components/to-play/home-to-play.component';
import { HomeStandingsComponent } from './routes/home/components/standings/home-standings.component';
import { HomeSeasonComponent } from './routes/home/components/season/home-season.component';
import { HomeResultsComponent } from './routes/home/components/results/home-results.component';
import { NotFoundComponent } from './routes/not-found/not-found.component';
import { ProfilePageComponent } from './routes/profile/profile.component';
import { ChangelogPageComponent } from './routes/changelog/changelog.component';
import { ChangelogReleaseComponent } from './routes/changelog/components/changelog-release/changelog-release.component';
import { WhatsNewDialogComponent } from './routes/changelog/components/whats-new/whats-new-dialog.component';
import { readStoredKeycloakTokens } from './core/keycloak/keycloak-offline-tokens';
import { provideServiceWorker } from '@angular/service-worker';

registerLocaleData(localeFr);

const storedKeycloakTokens = readStoredKeycloakTokens();

const devCondition = createInterceptorCondition<IncludeBearerTokenCondition>({
  urlPattern: /^(http:\/\/localhost:5184)(\/.*)?$/i,
  bearerPrefix: 'Bearer',
});

const prodCondition = createInterceptorCondition<IncludeBearerTokenCondition>({
  urlPattern: /^(https:\/\/gameon-api.valentinvirot.fr)(\/.*)?$/i,
  bearerPrefix: 'Bearer',
});

@NgModule({
  declarations: [
    AppComponent,
    CommonLayoutComponent,
    HomeComponent,
    ProfilePageComponent,
    HomeHeaderComponent,
    HomeLastMatchComponent,
    HomeToPlayComponent,
    HomeStandingsComponent,
    HomeSeasonComponent,
    HomeResultsComponent,
    NotFoundComponent,
    ChangelogPageComponent,
    ChangelogReleaseComponent,
    WhatsNewDialogComponent,
  ],
  imports: [
    BrowserModule,
    AppRoutingModule,
    SharedModule,
    FontAwesomeModule,
    BrowserAnimationsModule,
    StoreModule.forRoot({
      player: playerReducer,
      globalStats: playerStatsReducer,
    }),
    ClipboardModule,
  ],
  providers: [
    provideKeycloak({
      config: {
        url: environment.keycloak.url,
        realm: environment.keycloak.realm,
        clientId: environment.keycloak.clientId,
      },
      initOptions: {
        onLoad: 'check-sso',
        silentCheckSsoRedirectUri: `${window.location.origin}/assets/silent-check-sso.html`,
        // Disabled so a restored offline refresh token (see below) is used
        // via a direct token-endpoint refresh instead of being silently
        // dropped when the browser's SSO session cookie is stale/gone.
        checkLoginIframe: false,
        scope: 'offline_access',
        ...storedKeycloakTokens,
      },
      features: [
        withAutoRefreshToken({
          sessionTimeout: 30 * 60 * 1000,
          onInactivityTimeout: 'login',
        }),
      ],
      providers: [AutoRefreshTokenService, UserActivityService],
    }),
    { provide: LOCALE_ID, useValue: 'fr' },
    {
      provide: INCLUDE_BEARER_TOKEN_INTERCEPTOR_CONFIG,
      useValue: [devCondition, prodCondition],
    },
    provideHttpClient(
      withXhr(),
      withInterceptors([includeBearerTokenInterceptor]),
    ),
    // Chrome on Android only offers a real PWA install (WebAPK, standalone
    // window) — rather than a plain browser shortcut — for sites that register
    // a service worker with a fetch handler. Registration is deferred until the
    // app is stable so it never competes with the initial Keycloak check-sso.
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
  bootstrap: [AppComponent],
})
export class AppModule {}
