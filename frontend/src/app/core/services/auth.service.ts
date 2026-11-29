import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { Router } from '@angular/router';

export interface AuthResponse {
  token: string;
  username: string;
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private apiUrl = '/api/auth';

  private currentUserSubject = new BehaviorSubject<AuthResponse | null>(
    this.getUserFromStorage(),
  );
  public currentUser$ = this.currentUserSubject.asObservable();

  login(username: string, password: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiUrl}/login`, { username, password })
      .pipe(
        tap((response) => {
          localStorage.setItem('token', response.token);
          localStorage.setItem('username', response.username);
          this.currentUserSubject.next(response);
        }),
      );
  }

  logout(): void {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    this.currentUserSubject.next(null);
    this.router.navigate(['/login']);
  }

  getToken(): string | null {
    return localStorage.getItem('token');
  }

  isLoggedIn(): boolean {
    return !!this.getToken();
  }

  private getUserFromStorage(): AuthResponse | null {
    const token = localStorage.getItem('token');
    const username = localStorage.getItem('username');
    if (token && username) {
      return { token, username };
    }
    return null;
  }
}

// import { Injectable, inject } from '@angular/core';
// import { HttpClient } from '@angular/common/http';
// import { BehaviorSubject, Observable, tap } from 'rxjs';
// import { Router } from '@angular/router';

// export interface AuthResponse {
//   token: string;
//   username: string;
// }

// @Injectable({
//   providedIn: 'root',
// })
// export class AuthService {
//   private http = inject(HttpClient);
//   private router = inject(Router);
//   private apiUrl = '/api/auth';

//   private currentUserSubject = new BehaviorSubject<AuthResponse | null>(
//     this.getUserFromStorage(),
//   );
//   public currentUser$ = this.currentUserSubject.asObservable();

//   login(username: string, password: string): Observable<AuthResponse> {
//     console.log('📡 AUTH SERVICE: Sending login request for user:', username);

//     return this.http
//       .post<AuthResponse>(`${this.apiUrl}/login`, { username, password })
//       .pipe(
//         tap((response) => {
//           console.log(
//             '✅ AUTH SERVICE: Login successful. Token received:',
//             response.token.substring(0, 20) + '...',
//           );
//           localStorage.setItem('token', response.token);
//           localStorage.setItem('username', response.username);
//           this.currentUserSubject.next(response);
//           console.log('💾 AUTH SERVICE: Token saved to localStorage.');
//         }),
//       );
//   }

//   logout(): void {
//     console.log('🚪 AUTH SERVICE: Logging out. Removing token.');
//     localStorage.removeItem('token');
//     localStorage.removeItem('username');
//     this.currentUserSubject.next(null);
//     this.router.navigate(['/login']);
//   }

//   getToken(): string | null {
//     return localStorage.getItem('token');
//   }

//   isLoggedIn(): boolean {
//     return !!this.getToken();
//   }

//   private getUserFromStorage(): AuthResponse | null {
//     const token = localStorage.getItem('token');
//     const username = localStorage.getItem('username');
//     if (token && username) {
//       return { token, username };
//     }
//     return null;
//   }
// }
