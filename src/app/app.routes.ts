

 
import { Routes } from '@angular/router';
import { Showroom } from './components/showroom/showroom';
import { LoginComponent } from './components/login/login';
import { WelcomeScreen } from './components/welcome-screen/welcome-screen';
import { authGuard } from './guards/auth.guard';
import { Customization } from './components/customization/customization';
<<<<<<< HEAD
import { JacketCustomization } from './components/jacket-customization/jacket-customization';
import { SharedProduct } from './components/shared-product/shared-product';
 
=======
import { SharedProduct } from './components/shared-product/shared-product';

>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
export const routes: Routes = [
  { path: '', component: Showroom, canActivate: [authGuard] },
  { path: 'welcome', component: WelcomeScreen, canActivate: [authGuard] },
  { path: 'shared-product', component: SharedProduct },
<<<<<<< HEAD
  { path: 'customization/jacket', component: JacketCustomization, canActivate: [authGuard] },
  { path: 'customization/jacket/:type', component: JacketCustomization, canActivate: [authGuard] },
=======
>>>>>>> 4f7993b379db6e6afe416bb07e4bf9f992961669
  { path: 'customization/:type', component: Customization, canActivate: [authGuard] },
  { path: 'customization', component: Customization, canActivate: [authGuard] },
  { path: 'login', component: LoginComponent },
  // catch-all redirect could be added if desired
];
 