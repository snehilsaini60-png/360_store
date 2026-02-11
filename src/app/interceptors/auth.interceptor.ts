import { HttpInterceptorFn } from '@angular/common/http';

/**
 * Auth interceptor to add Bearer token from localStorage to each outgoing HTTP request.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = localStorage.getItem('token');
  
  // Clone request with credentials
  let clonedReq = req.clone();
  
  if (token) {
    clonedReq = clonedReq.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });
  }
  
  return next(clonedReq);
};
