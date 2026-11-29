import {
  Component,
  ElementRef,
  HostListener,
  inject,
  signal,
  computed,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../core/auth.service';
import { ToastService } from '../../core/toast.service';
import { apiUrl } from '../../core/api.config';

@Component({
  selector: 'app-profile-menu',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './profile-menu.component.html',
  styleUrls: ['./profile-menu.component.scss'],
})
export class ProfileMenuComponent {
  public auth = inject(AuthService);
  private toast = inject(ToastService);
  private elementRef = inject(ElementRef);
  private http = inject(HttpClient);

  readonly isOpen = signal(false);
  readonly showPasswordModal = signal(false);
  readonly isSubmittingPassword = signal(false);

  readonly showReportModal = signal(false);
  readonly isSubmittingReport = signal(false);

  // Issue reporting state
  reportCategory = 'Software Bug / Glitch';
  reportMessage = '';
  reportError = '';

  // Form state
  currentPassword = '';
  newPassword = '';
  confirmPassword = '';
  showCurrentPwd = false;
  showNewPwd = false;
  showConfirmPwd = false;
  passwordError = '';

  readonly user = this.auth.user;

  readonly initials = computed(() => {
    const u = this.user();
    if (!u) return 'U';
    const name = (u.fullName || u.email || '').trim();
    if (!name) return 'U';
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  });

  readonly formattedRole = computed(() => {
    const role = this.user()?.role;
    switch (role) {
      case 'SystemAdmin':
        return 'System Administrator';
      case 'TriageNurse':
        return 'Triage Nurse';
      case 'DischargeClerk':
        return 'Discharge Clerk';
      case 'AmbulanceDriver':
        return 'Ambulance Driver';
      case 'Dispatcher':
        return 'Emergency Dispatcher';
      default:
        return role || 'Staff Member';
    }
  });

  // Password validation checks
  get hasMinLength(): boolean {
    return this.newPassword.length >= 8;
  }
  get hasUpper(): boolean {
    return /[A-Z]/.test(this.newPassword);
  }
  get hasLower(): boolean {
    return /[a-z]/.test(this.newPassword);
  }
  get hasDigit(): boolean {
    return /\d/.test(this.newPassword);
  }
  get hasSpecial(): boolean {
    return /[^A-Za-z0-9]/.test(this.newPassword);
  }
  get isPasswordMatching(): boolean {
    return (
      this.newPassword.length > 0 &&
      this.newPassword === this.confirmPassword
    );
  }
  get isPasswordValid(): boolean {
    return (
      this.currentPassword.trim().length > 0 &&
      this.hasMinLength &&
      this.hasUpper &&
      this.hasLower &&
      this.hasDigit &&
      this.hasSpecial &&
      this.isPasswordMatching &&
      this.currentPassword !== this.newPassword
    );
  }

  toggleMenu(event?: MouseEvent): void {
    if (event) {
      event.stopPropagation();
    }
    this.isOpen.update((v) => !v);
  }

  closeMenu(): void {
    this.isOpen.set(false);
  }

  openPasswordModal(): void {
    this.isOpen.set(false);
    this.currentPassword = '';
    this.newPassword = '';
    this.confirmPassword = '';
    this.showCurrentPwd = false;
    this.showNewPwd = false;
    this.showConfirmPwd = false;
    this.passwordError = '';
    this.showPasswordModal.set(true);
  }

  closePasswordModal(): void {
    this.showPasswordModal.set(false);
    this.currentPassword = '';
    this.newPassword = '';
    this.confirmPassword = '';
    this.passwordError = '';
  }

  submitPasswordChange(): void {
    if (!this.isPasswordValid || this.isSubmittingPassword()) return;

    if (this.currentPassword === this.newPassword) {
      this.passwordError = 'New password cannot be the same as your current password.';
      return;
    }

    this.isSubmittingPassword.set(true);
    this.passwordError = '';

    this.auth
      .changePassword(
        this.currentPassword,
        this.newPassword,
        this.confirmPassword,
      )
      .subscribe({
        next: (res) => {
          this.isSubmittingPassword.set(false);
          this.toast.success(res.message || 'Password updated successfully!');
          this.closePasswordModal();
        },
        error: (err) => {
          this.isSubmittingPassword.set(false);
          const msg =
            err.error?.message ||
            'Failed to change password. Please verify your current password.';
          this.passwordError = msg;
          this.toast.error(msg);
        },
      });
  }

  openReportModal(): void {
    this.closeMenu();
    this.reportCategory = 'Software Bug / Glitch';
    this.reportMessage = '';
    this.reportError = '';
    this.showReportModal.set(true);
  }

  closeReportModal(): void {
    this.showReportModal.set(false);
    this.reportMessage = '';
    this.reportError = '';
  }

  submitReport(): void {
    const msg = this.reportMessage.trim();
    if (!msg) {
      this.reportError = 'Please describe the problem or issue you encountered.';
      return;
    }
    if (this.isSubmittingReport()) return;

    this.isSubmittingReport.set(true);
    this.reportError = '';

    const u = this.user();
    const payload = {
      fullName: u?.fullName || u?.email || 'Authenticated Staff',
      contactInfo: u?.email || 'N/A',
      requestedRole: this.reportCategory,
      hospitalFacility:
        u?.hospitalName ||
        (u?.role === 'Dispatcher'
          ? 'Central 907 Command'
          : 'Addis Emergency Network'),
      message: msg,
    };

    this.http.post(`${apiUrl}/support/request`, payload).subscribe({
      next: () => {
        this.isSubmittingReport.set(false);
        this.toast.success(
          'Your report has been transmitted to the System Administrator.'
        );
        this.closeReportModal();
      },
      error: (err) => {
        this.isSubmittingReport.set(false);
        const errorMsg =
          err.error?.message || 'Failed to submit report. Please try again.';
        this.reportError = errorMsg;
        this.toast.error(errorMsg);
      },
    });
  }

  signOut(): void {
    this.closeMenu();
    this.toast.info('You have been signed out.');
    this.auth.logout();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (
      this.isOpen() &&
      !this.elementRef.nativeElement.contains(event.target as Node)
    ) {
      this.closeMenu();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.showReportModal()) {
      this.closeReportModal();
    } else if (this.showPasswordModal()) {
      this.closePasswordModal();
    } else if (this.isOpen()) {
      this.closeMenu();
    }
  }
}
