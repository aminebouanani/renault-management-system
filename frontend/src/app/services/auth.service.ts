// src/app/services/auth.service.ts
import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http'; // Ensure HttpErrorResponse is imported
import { Observable, BehaviorSubject, throwError } from 'rxjs'; // Ensure throwError is imported
import { tap, catchError } from 'rxjs/operators'; // Ensure tap and catchError are imported
import { Router } from '@angular/router';

export interface AuthResponse {
  message: string;
  token: string;
  user: User
}

export interface User {
   id: number;
  email: string;
  name: string;
  location?: string | null;
  phone_number?: string | null;
  date_of_birth?: string | Date | null;
  bio?: string | null;
  job_title?: string | null;            // ADDED
  department?: string | null;           // ADDED
  employee_id?: string | null;          // ADDED
  profile_picture_url?: string | null;  // ADDED
  preferred_language?: string | null;   // ADDED
  created_at?: string | Date;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = 'http://localhost:3000/api/auth';
  private tokenKey = 'authToken';
  private userKey = 'currentUser';

  private isAuthenticatedSubject = new BehaviorSubject<boolean>(this.hasToken());
  public isAuthenticated$ = this.isAuthenticatedSubject.asObservable();

  private currentUserSubject = new BehaviorSubject<User | null>(this.getUserFromStorage());
  public currentUser$ = this.currentUserSubject.asObservable();


  constructor(private http: HttpClient, private router: Router) { }

  login(credentials: { email: string, password: string }): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/login`, credentials).pipe(
      tap(response => {
        if (response.token && response.user) {
          localStorage.setItem(this.tokenKey, response.token);
          localStorage.setItem(this.userKey, JSON.stringify(response.user));
          this.isAuthenticatedSubject.next(true);
          this.currentUserSubject.next(response.user);
        }
      })
    );
  }

  register(userData: any): Observable<any> { // Define userData interface if needed
    return this.http.post(`${this.apiUrl}/register`, userData);
  }

  logout(): void {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.userKey);
    this.isAuthenticatedSubject.next(false);
    this.currentUserSubject.next(null);
    this.router.navigate(['/login']);
  }

  getToken(): string | null {
    return localStorage.getItem(this.tokenKey);
  }

  private getUserFromStorage(): User | null {
    const user = localStorage.getItem(this.userKey);
    return user ? JSON.parse(user) : null;
  }

  private hasToken(): boolean {
    return !!localStorage.getItem(this.tokenKey);
  }

  isLoggedIn(): boolean {
    return this.hasToken();
  }

  fetchUserProfile(): Observable<User> {
    return this.http.get<User>('http://localhost:3000/api/users/me').pipe(
      tap(user => {
        localStorage.setItem(this.userKey, JSON.stringify(user)); // Update stored user
        this.currentUserSubject.next(user);
      })
    );
  }
  updateUserProfile(profileData: {
    name: string;
    location: string | null;
    phone_number: string | null;
    date_of_birth: string | null;
    bio: string | null;
    job_title: string | null;
    department: string | null;
    employee_id: string | null;
    profile_picture_url: string | null;
    preferred_language: string | null;
  }): Observable<{ message: string, user: User }> {
    const dataToSend = { ...profileData };
    // Ensure empty strings become null if backend expects null for optional fields
    if (dataToSend.date_of_birth === '') dataToSend.date_of_birth = null;
    if (dataToSend.location === '') dataToSend.location = null;
    if (dataToSend.phone_number === '') dataToSend.phone_number = null;
    if (dataToSend.bio === '') dataToSend.bio = null;
    if (dataToSend.job_title === '') dataToSend.job_title = null;
    if (dataToSend.department === '') dataToSend.department = null;
    if (dataToSend.employee_id === '') dataToSend.employee_id = null;
    if (dataToSend.profile_picture_url === '') dataToSend.profile_picture_url = null;
    if (dataToSend.preferred_language === '') dataToSend.preferred_language = null;


    return this.http.put<{ message: string, user: User }>(`http://localhost:3000/api/users/me/profile`, dataToSend).pipe(
      tap(response => {
        if (response.user) {
          localStorage.setItem(this.userKey, JSON.stringify(response.user));
          this.currentUserSubject.next(response.user);
        }
      }),
      catchError(this.handleProfileUpdateError) // Use the error handler
    );
  }

  // --- INSERT THIS ERROR HANDLER BACK ---
  private handleProfileUpdateError(error: HttpErrorResponse) {
    let errorMessage = 'An unknown error occurred during profile update!';
    if (error.error instanceof ErrorEvent) {
      errorMessage = `Client-side error: ${error.error.message}`;
    } else {
      errorMessage = `Server error: ${error.error?.message || error.message || 'Server error'}`;
    }
    console.error("Profile update error:", error);
    return throwError(() => new Error(errorMessage)); // Return an observable error
  }

}
