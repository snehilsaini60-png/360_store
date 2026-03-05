

import { Routes } from '@angular/router';
import { Showroom } from './components/showroom/showroom';
import { LoginComponent } from './components/login/login';
import { WelcomeScreen } from './components/welcome-screen/welcome-screen';
import { authGuard } from './guards/auth.guard';
import { Customization } from './components/customization/customization';
import { SharedProduct } from './components/shared-product/shared-product';

export const routes: Routes = [
  { path: '', component: Showroom, canActivate: [authGuard] },
  { path: 'welcome', component: WelcomeScreen, canActivate: [authGuard] },
  { path: 'shared-product', component: SharedProduct },
  { path: 'customization/:type', component: Customization, canActivate: [authGuard] },
  { path: 'customization', component: Customization, canActivate: [authGuard] },
  { path: 'login', component: LoginComponent },
  // catch-all redirect could be added if desired
];
