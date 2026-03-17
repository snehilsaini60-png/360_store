import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

/**
 * Auth interceptor to add Bearer token from localStorage to each outgoing HTTP request.
 * Also handles 401 Unauthorized responses by clearing token and redirecting to logout.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = localStorage.getItem('token');
  const router = inject(Router);
  
  // Clone request with credentials
  let clonedReq = req.clone();
  
  if (token) {
    clonedReq = clonedReq.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });
  }
  
  return next(clonedReq).pipe(
    catchError((error) => {
      // Handle 401 Unauthorized response
      if (error.status === 401) {
        // Remove token from localStorage
        localStorage.removeItem('token');
        
        // Redirect to login page
        router.navigate(['/login']);
      }
      
      return throwError(() => error);
    })
  );
};
