

import { Routes } from '@angular/router';
import { Showroom } from './components/showroom/showroom';
import { LoginComponent } from './components/login/login';
import { authGuard } from './guards/auth.guard';
import { Customization } from './components/customization/customization';
import { SharedProduct } from './components/shared-product/shared-product';

export const routes: Routes = [
  { path: '', component: Showroom, canActivate: [authGuard] },
  { path: 'shared-product', component: SharedProduct },
  { path: 'customization/:type', component: Customization, canActivate: [authGuard] },
  { path: 'customization', component: Customization, canActivate: [authGuard] },
  { path: 'login', component: LoginComponent }
];
