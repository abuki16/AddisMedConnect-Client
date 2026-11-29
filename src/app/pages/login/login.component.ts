import {
  Component,
  ChangeDetectorRef,
  inject,
  OnInit,
  OnDestroy,
  HostListener,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ReactiveFormsModule,
  FormsModule,
  FormBuilder,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { finalize } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../core/auth.service';
import { ToastService } from '../../core/toast.service';
import { apiUrl } from '../../core/api.config';

export interface SystemServiceItem {
  badge: string;
  icon: string;
  title: string;
  tagline: string;
  description: string;
  metrics: { label: string; value: string }[];
  capabilities: string[];
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent implements OnInit, OnDestroy {
  showPassword = false;
  loading = false;
  lockoutMessage: string | null = null;
  lockoutSeconds = 0;
  private lockoutTimer: any = null;

  isAuthModalOpen = false;

  readonly services: SystemServiceItem[] = [
    {
      badge: 'CENTRAL 907 DISPATCH',
      icon: 'emergency',
      title: 'Metropolitan Emergency Dispatch (907)',
      tagline: 'Intelligent Call Intake & Immediate Hospital Bed Reservation',
      description:
        'Centralized emergency operations connecting reporting parties to the closest equipped medical center with guaranteed bed availability and rapid vehicle dispatch.',
      metrics: [
        { label: 'Dispatch Target', value: '< 3 mins' },
        { label: 'Facility Match', value: 'Automated' },
        { label: 'Priority Levels', value: 'Red / Yellow / Green' },
      ],
      capabilities: [
        'Caller GPS geocoding & sub-city routing across Addis Ababa',
        'Automated nearest hospital bed reservation upon incident creation',
        'Real-time ambulance dispatch telemetry synchronization',
      ],
    },
    {
      badge: 'BED NETWORK REGISTRY',
      icon: 'hotel',
      title: 'Addis Bed Coordination Network',
      tagline: 'Metropolitan Real-Time Bed Capacity & ICU Registry',
      description:
        'Live citywide visibility into emergency, intensive care, and surgical bed capacity across partner hospitals to eliminate patient diversion and delay in treatment.',
      metrics: [
        { label: 'Hospital Network', value: 'Referral Hospital Network' },
        { label: 'Bed Telemetry', value: 'Real-Time Sync' },
        { label: 'Status Tracking', value: 'Free / Held / Occupied' },
      ],
      capabilities: [
        'Multi-hospital emergency bed availability registry',
        'Pre-arrival bed holding by central dispatch to protect critical slots',
        'Immediate capacity updates across healthcare centers',
      ],
    },
    {
      badge: 'FLEET TELEMETRY & GIS',
      icon: 'near_me',
      title: 'Citywide Ambulance Fleet Telemetry',
      tagline: 'Satellite GPS Navigation & Addis Plateau Elevation Tracking',
      description:
        'High-precision telemetry suite monitoring emergency vehicles across Addis Ababa with live speedometer, elevation (2,355m ASL), and transit path routing.',
      metrics: [
        { label: 'Navigation', value: 'Satellite GPS & GIS' },
        { label: 'Telemetry Ping', value: 'Real-Time Broadcast' },
        { label: 'Elevation Tracking', value: 'Addis Plateau ASL' },
      ],
      capabilities: [
        'Live vehicle positioning with siren beacon pulse effect',
        'Turn-by-turn routing between patient pickup and receiving facility',
        'Direct caller communication and gate access coordination',
      ],
    },
    {
      badge: 'CLINICAL TRIAGE',
      icon: 'medical_services',
      title: 'ETAT Emergency Clinical Intake',
      tagline: 'Standardized Triage Assessment & Immediate Care Intake',
      description:
        'Clinical intake portal utilizing Emergency Triage Assessment and Treatment protocols to prioritize acute medical and trauma cases with structured vital signs.',
      metrics: [
        { label: 'Protocol', value: 'WHO / ETAT Standard' },
        { label: 'Vitals Monitored', value: 'BP, HR, SpO2, RR, AVPU' },
        { label: 'Admission Delay', value: 'Zero Wait Policy' },
      ],
      capabilities: [
        'Dynamic vital signs charting with color-coded alerts',
        'Direct nurse handover from incoming ambulance crew',
        'Immediate hospital bed occupancy and triage admission',
      ],
    },
    {
      badge: 'DISCHARGE & BED CLEARING',
      icon: 'clean_hands',
      title: 'Patient Discharge & Bed Optimization',
      tagline: 'Rapid Bed Sanitation Handoff & Patient Flow Coordination',
      description:
        'Streamlined discharge workflows facilitating patient departure, clinical case summaries, and immediate turnover to environmental services for bed sanitization.',
      metrics: [
        { label: 'Bed Turnover', value: 'Accelerated' },
        { label: 'Clinical Summary', value: 'Structured Audit' },
        { label: 'Capacity Recovery', value: 'Immediate' },
      ],
      capabilities: [
        'Structured discharge summary and vitals history review',
        'Sanitization status transition (Occupied -> Cleaning -> Free)',
        'Permanent audit log for healthcare quality assurance',
      ],
    },
  ];

  form;

  constructor(
    private fb: FormBuilder,
    public auth: AuthService,
    private toast: ToastService,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private http: HttpClient,
  ) {
    this.form = this.fb.group({
      email: ['', [Validators.required]],
      password: ['', Validators.required],
    });
  }

  ngOnInit(): void {}

  @HostListener('document:keydown.escape')
  onEscapePressed(): void {
    if (this.isAuthModalOpen) {
      this.closeAuthModal();
    }
  }

  scrollToTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  openAuthModal(): void {
    this.isAuthModalOpen = true;
    this.cdr.markForCheck();
  }

  closeAuthModal(): void {
    this.isAuthModalOpen = false;
    this.cdr.markForCheck();
  }

  ngOnDestroy(): void {
    if (this.lockoutTimer) {
      clearInterval(this.lockoutTimer);
      this.lockoutTimer = null;
    }
  }

  formatRemainingTime(seconds: number): string {
    if (seconds >= 86400) {
      const days = Math.floor(seconds / 86400);
      const hours = Math.floor((seconds % 86400) / 3600);
      return `${days} day(s) ${hours} hr(s)`;
    }
    if (seconds >= 3600) {
      const hours = Math.floor(seconds / 3600);
      const mins = Math.floor((seconds % 3600) / 60);
      const secs = seconds % 60;
      return `${hours}h ${mins}m ${secs}s`;
    }
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs < 10 ? '0' : ''}${secs}s`;
  }

  startLockoutCountdown(): void {
    if (this.lockoutTimer) clearInterval(this.lockoutTimer);
    if (this.lockoutSeconds <= 0) return;

    this.lockoutTimer = setInterval(() => {
      this.lockoutSeconds--;
      if (this.lockoutSeconds <= 0) {
        clearInterval(this.lockoutTimer);
        this.lockoutTimer = null;
        this.lockoutMessage = null;
        this.toast.info('Lockout duration has expired. You may now attempt to sign in again.');
      }
      this.cdr.markForCheck();
    }, 1000);
  }

  continueToDashboard(): void {
    this.router.navigateByUrl(this.auth.landingPath());
  }

  signOut(): void {
    this.auth.logout();
    this.toast.info('You have been signed out.');
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.warning('Please fill in your credentials to sign in.');
      return;
    }

    this.loading = true;
    const { email, password } = this.form.getRawValue();

    this.auth
      .login(
        (email || '').trim(),
        password || '',
      )
      .pipe(
        finalize(() => {
          this.loading = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: (r) => {
          this.closeAuthModal();
          this.toast.success(
            `Welcome back, ${r.user.fullName || r.user.email}!`,
          );
          this.auth.completeLogin(r);
          this.router.navigateByUrl(this.auth.landingPath(r.user.role));
        },
        error: (err) => {
          let errorMsg = '';
          if (err.status === 423) {
            errorMsg =
              err.error?.message ||
              'Security Alert: Account has been locked due to repeated failed login attempts.';
            this.lockoutMessage = errorMsg;
            this.lockoutSeconds = err.error?.retryAfterSeconds || 300;
            this.startLockoutCountdown();
            this.toast.error(errorMsg, 8000);
          } else if (err.status === 401) {
            errorMsg =
              err.error?.message ||
              'Invalid email/username or password.';
            this.lockoutMessage = null;
            if (errorMsg.includes('remaining') || errorMsg.includes('trial')) {
              this.toast.warning(errorMsg, 7000);
            } else {
              this.toast.error(errorMsg);
            }
          } else if (err.status === 0) {
            errorMsg =
              'Cannot connect to the AddisMedConnect backend service. Please verify the API server is running.';
            this.toast.error(errorMsg);
          } else {
            errorMsg =
              err.error?.message ||
              `Authentication service error (${err.status}).`;
            this.toast.error(errorMsg);
          }
          this.cdr.markForCheck();
        },
      });
  }
}
