import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const token = authService.getToken();

  if (token && req.url.includes('/api/')) {
    const cloned = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });
    return next(cloned);
  }

  return next(req);
};

// import { HttpInterceptorFn } from '@angular/common/http';
// import { inject } from '@angular/core';
// import { AuthService } from '../services/auth.service';

// export const authInterceptor: HttpInterceptorFn = (req, next) => {
//   const authService = inject(AuthService);
//   const token = authService.getToken();

//   console.log('🛡️ INTERCEPTOR: Outgoing request to:', req.url);

//   if (token && req.url.includes('/api/')) {
//     console.log('🔑 INTERCEPTOR: Token found, adding Authorization header.');

//     const cloned = req.clone({
//       setHeaders: {
//         Authorization: `Bearer ${token}`,
//       },
//     });

//     console.log(
//       '✅ INTERCEPTOR: Final headers ->',
//       cloned.headers
//         .keys()
//         .map(
//           (key) => `${key}: ${cloned.headers.get(key)?.substring(0, 20)}...`,
//         ),
//     );
//     return next(cloned);
//   }

//   console.log('❌ INTERCEPTOR: No token or not an API request. Sending as-is.');
//   return next(req);
// };
