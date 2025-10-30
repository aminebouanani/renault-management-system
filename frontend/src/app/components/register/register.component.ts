// src/app/components/register/register.component.ts
import { Component } from '@angular/core';
import { Router, RouterModule } from '@angular/router'; // Added RouterModule
import { AuthService } from '../../services/auth.service';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [FormsModule, CommonModule, RouterModule], // Added RouterModule
  templateUrl: './register.component.html',
  styleUrls: ['./register.component.scss'] // You can share login.component.scss or create a new one
})
export class RegisterComponent {
  userData = {
    name: '',
    email: '',
    password: ''
  };
  confirmPassword = ''; // For password confirmation
  errorMessage: string | null = null;
  successMessage: string | null = null;
  isLoading = false;

  constructor(private authService: AuthService, private router: Router) {}

  onRegister(): void {
    if (!this.userData.name || !this.userData.email || !this.userData.password) {
      this.errorMessage = "Name, email, and password are required.";
      return;
    }
    if (this.userData.password.length < 6) {
      this.errorMessage = "Password must be at least 6 characters long.";
      return;
    }
    if (this.userData.password !== this.confirmPassword) {
      this.errorMessage = "Passwords do not match.";
      return;
    }

    this.isLoading = true;
    this.errorMessage = null;
    this.successMessage = null;

    this.authService.register(this.userData).subscribe({
      next: (response) => {
        this.isLoading = false;
        this.successMessage = response.message || 'Registration successful! Please login.';
        console.log('Registration successful', response);
        // Optionally navigate to login after a short delay or let user click a link
        setTimeout(() => {
          this.router.navigate(['/login']);
        }, 2000);
      },
      error: (err) => {
        this.isLoading = false;
        this.errorMessage = err.error?.message || 'Registration failed. Please try again.';
        console.error('Registration error', err);
      }
    });
  }
}
