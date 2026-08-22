import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  // Autenticação (layout em branco) — casada antes dos shells de layout
  {
    path: 'login',
    loadComponent: () => import('./pages/public/login.component').then((m) => m.LoginPageComponent),
  },
  {
    path: 'registro',
    loadComponent: () => import('./pages/public/register.component').then((m) => m.RegisterPageComponent),
  },

  // Área do leiloeiro (guardada, layout com sidebar)
  {
    path: 'app',
    canActivate: [authGuard],
    loadComponent: () => import('./components/layout/app-layout.component').then((m) => m.AppLayoutComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/app/dashboard.component').then((m) => m.DashboardPageComponent),
      },
      {
        path: 'leiloes',
        loadComponent: () =>
          import('./pages/app/auctions-admin.component').then((m) => m.AuctionsAdminPageComponent),
      },
      {
        path: 'lotes',
        loadComponent: () => import('./pages/app/lots-admin.component').then((m) => m.LotsAdminPageComponent),
      },
      {
        path: 'lotes/:id',
        loadComponent: () => import('./pages/app/lot-editor.component').then((m) => m.LotEditorPageComponent),
      },
      {
        path: 'arremates',
        loadComponent: () => import('./pages/app/awards.component').then((m) => m.AwardsPageComponent),
      },
      {
        path: 'participantes',
        loadComponent: () => import('./pages/app/bidders.component').then((m) => m.BiddersPageComponent),
      },
      {
        path: 'configuracoes',
        loadComponent: () => import('./pages/app/settings.component').then((m) => m.SettingsPageComponent),
      },
    ],
  },

  // Site público
  {
    path: '',
    loadComponent: () => import('./components/layout/public-layout.component').then((m) => m.PublicLayoutComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/public/home.component').then((m) => m.HomePageComponent),
      },
      {
        path: 'leiloes',
        loadComponent: () => import('./pages/public/auctions.component').then((m) => m.AuctionsPageComponent),
      },
      {
        path: 'leilao/:slug',
        loadComponent: () => import('./pages/public/auction.component').then((m) => m.AuctionPageComponent),
      },
      {
        path: 'lote/:slug',
        loadComponent: () => import('./pages/public/lot.component').then((m) => m.LotPageComponent),
      },
      {
        path: 'meus-lances',
        loadComponent: () => import('./pages/public/my-bids.component').then((m) => m.MyBidsPageComponent),
      },
      {
        path: 'como-funciona',
        loadComponent: () =>
          import('./pages/public/how-it-works.component').then((m) => m.HowItWorksPageComponent),
      },
    ],
  },

  // 404
  {
    path: '**',
    loadComponent: () => import('./pages/app/not-found.component').then((m) => m.NotFoundPageComponent),
  },
];
