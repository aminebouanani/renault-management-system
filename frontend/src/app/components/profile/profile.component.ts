// src/app/components/profile/profile.component.ts
import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService, User } from '../../services/auth.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.scss']
})
export class ProfileComponent implements OnInit, OnDestroy {
  user: User | null = null;
  editableUser: {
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
  } = {
    name: '', location: null, phone_number: null, date_of_birth: null, bio: null,
    job_title: null, department: null, employee_id: null, profile_picture_url: null, preferred_language: null
  };

  isLoading = false;
  isEditing = false;
  isSaving = false;

  errorMessage: string | null = null;
  successMessage: string | null = null;

  private userSubscription: Subscription | undefined;

  languageOptions = [
    { code: 'en', name: 'English' },
    { code: 'fr', name: 'Français (French)' },
    { code: 'es', name: 'Español (Spanish)' },
    { code: 'de', name: 'Deutsch (German)' },
  ];

  constructor(private authService: AuthService) {}

  ngOnInit(): void {
    this.isLoading = true;
    this.errorMessage = null;
    this.successMessage = null;

    this.userSubscription = this.authService.currentUser$.subscribe(currentUser => {
      this.user = currentUser;
      if (currentUser) {
        this.resetEditableUser();
        this.isLoading = false;
      } else {
        this.fetchProfileFromApi();
      }
    });
    if (!this.user && !this.isLoading) {
        this.fetchProfileFromApi();
    }
  }

  fetchProfileFromApi(): void {
    this.isLoading = true;
    this.errorMessage = null;
    this.successMessage = null;
    this.authService.fetchUserProfile().subscribe({
      next: (profile) => {
        this.isLoading = false;
      },
      error: (err) => {
        this.errorMessage = err.message || 'Failed to load user profile.';
        this.isLoading = false;
      }
    });
  }

  toggleEditMode(): void {
    this.isEditing = !this.isEditing;
    this.errorMessage = null;
    this.successMessage = null;
    if (this.isEditing) {
      this.resetEditableUser();
    }
  }

  resetEditableUser(): void {
    if (this.user) {
      this.editableUser = {
        name: this.user.name,
        location: this.user.location || null,
        phone_number: this.user.phone_number || null,
        date_of_birth: this.user.date_of_birth ? (typeof this.user.date_of_birth === 'string' ? this.user.date_of_birth.split('T')[0] : new Date(this.user.date_of_birth).toISOString().split('T')[0]) : null,
        bio: this.user.bio || null,
        job_title: this.user.job_title || null,
        department: this.user.department || null,
        employee_id: this.user.employee_id || null,
        profile_picture_url: this.user.profile_picture_url || null,
        preferred_language: this.user.preferred_language || null
      };
    }
  }

  onSaveProfile(): void {
    if (!this.editableUser.name || this.editableUser.name.trim() === '') {
      this.errorMessage = 'Name cannot be empty.';
      return;
    }

    this.isSaving = true;
    this.errorMessage = null;
    this.successMessage = null;

    const profileToSave = {
        name: this.editableUser.name.trim(),
        location: this.editableUser.location?.trim() || null,
        phone_number: this.editableUser.phone_number?.trim() || null,
        date_of_birth: this.editableUser.date_of_birth || null,
        bio: this.editableUser.bio?.trim() || null,
        job_title: this.editableUser.job_title?.trim() || null,
        department: this.editableUser.department?.trim() || null,
        employee_id: this.editableUser.employee_id?.trim() || null,
        profile_picture_url: this.editableUser.profile_picture_url?.trim() || null,
        preferred_language: this.editableUser.preferred_language || null,
    };
     for (const key in profileToSave) {
        if (profileToSave[key as keyof typeof profileToSave] === '') {
            (profileToSave[key as keyof typeof profileToSave] as any) = null;
        }
    }

    this.authService.updateUserProfile(profileToSave).subscribe({
      next: (response) => {
        this.successMessage = response.message || 'Profile updated successfully!';
        this.isSaving = false;
        this.isEditing = false;
      },
      error: (err) => {
        this.errorMessage = err.message || 'Failed to update profile.';
        this.isSaving = false;
      }
    });
  }

  // *** ADD THIS METHOD ***
  onImageError(event: Event): void {
    // Prevent the broken image icon from showing
    const target = event.target as HTMLImageElement;
    if (target) {
      target.style.display = 'none';
      // Or, you could set a default placeholder image if you have one
      // target.src = 'assets/images/default-avatar.png';
    }
  }

  ngOnDestroy(): void {
    if (this.userSubscription) {
      this.userSubscription.unsubscribe();
    }
  }
}