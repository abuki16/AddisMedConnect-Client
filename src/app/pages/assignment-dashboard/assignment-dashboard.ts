import {
  Component,
  OnInit,
  OnDestroy,
  ChangeDetectorRef,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Subscription } from 'rxjs';
import { ResourceStore, Ambulance, Bed } from '../../Store/resource.store';
import { BedSignalRService } from '../../services/bed-signalr.service';
import { ToastService } from '../../core/toast.service';
import { AuthService } from '../../core/auth.service';
import { apiUrl } from '../../core/api.config';

export interface RecommendedAmbulance {
  id: string;
  plateNumber: string;
  driverName?: string;
  phoneNumber?: string;
  currentLatitude?: number;
  currentLongitude?: number;
  isAvailable: boolean;
  isAtTargetHospital: boolean;
  stationedHospitalName?: string;
  distanceToHospitalKm?: number;
  distanceToPatientKm?: number;
  estimatedMinutesToPatient?: number;
  recommendationBadge: string;
  recommendationReason: string;
  priorityRank: number;
}

import { ProfileMenuComponent } from '../../components/profile-menu/profile-menu.component';

@Component({
  selector: 'app-assignment-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    ProfileMenuComponent,
  ],
  templateUrl: './assignment-dashboard.html',
  styleUrls: ['./assignment-dashboard.scss'],
})
export class AssignmentDashboardComponent implements OnInit, OnDestroy {
  public auth = inject(AuthService);
  readonly resourceStore = inject(ResourceStore);
  private bedSignalRService = inject(BedSignalRService);
  private toast = inject(ToastService);
  private cdr = inject(ChangeDetectorRef);
  private signalRSub!: Subscription;

  signOut(): void {
    this.auth.logout();
    this.toast.info('You have been signed out.');
  }

  get availableAmbulances(): Ambulance[] {
    return (this.resourceStore.ambulances() as Ambulance[]) || [];
  }

  get availableBeds(): Bed[] {
    const rawBeds = (this.resourceStore.beds() as any[]) || [];
    return rawBeds.filter((bed) => {
      const statusValue = bed.status !== undefined ? bed.status : bed.Status;
      return (
        statusValue === 0 ||
        statusValue === '0' ||
        String(statusValue).toLowerCase() === 'available'
      );
    });
  }

  incidentNumber: string | null = null;
  targetHospitalId: string | null = null;
  targetHospitalName: string = '';
  patientName: string = '';
  callerName: string = '';
  callerPhone: string = '';
  incidentReason: string = '';
  pickupAddress: string = '';
  pickupLatitude: number | null = null;
  pickupLongitude: number | null = null;

  recommendedAmbulances: RecommendedAmbulance[] = [];
  isLoadingRecommendations = false;

  assignmentForm!: FormGroup;
  isAssigning = false;
  isLoadingCase = true;
  isDispatched = false;

  get hospitalAmbulance(): RecommendedAmbulance | undefined {
    return this.recommendedAmbulances.find((a) => a.isAtTargetHospital);
  }

  get nearestAmbulance(): RecommendedAmbulance | undefined {
    return (
      this.recommendedAmbulances.find((a) => a.priorityRank === 2) ||
      this.recommendedAmbulances.find((a) => !a.isAtTargetHospital && a.distanceToPatientKm !== null)
    );
  }

  get selectedAmbulanceDetails(): RecommendedAmbulance | undefined {
    const selectedId = this.assignmentForm?.get('ambulanceId')?.value;
    if (!selectedId) return undefined;
    return this.recommendedAmbulances.find((a) => a.id === selectedId);
  }

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private fb: FormBuilder,
    private http: HttpClient,
  ) {}

  ngOnInit(): void {
    this.initForm();
    this.incidentNumber = this.route.snapshot.paramMap.get('incidentNumber');

    if (!this.incidentNumber) {
      this.toast.error('No active incident number found.');
      this.isLoadingCase = false;
      return;
    }

    this.resourceStore.loadAmbulances();
    this.fetchCaseDetailsAndBeds();

    // Start SignalR connection & handle real-time updates
    this.bedSignalRService.startConnection();
    this.signalRSub = this.bedSignalRService.bedStatusUpdated$.subscribe(() => {
      if (this.targetHospitalId) {
        this.resourceStore.loadAvailableBedsForHospital(this.targetHospitalId);
        this.fetchRecommendedAmbulances();
        this.cdr.detectChanges();
      }
    });
  }

  ngOnDestroy(): void {
    if (this.signalRSub) {
      this.signalRSub.unsubscribe();
    }
    if (this.targetHospitalId) {
      this.bedSignalRService.leaveHospitalGroup(this.targetHospitalId);
    }
    this.bedSignalRService.stopConnection();
  }

  initForm(): void {
    this.assignmentForm = this.fb.group({
      bedId: ['', Validators.required],
      ambulanceId: ['', Validators.required],
    });
  }

  fetchCaseDetailsAndBeds(): void {
    this.isLoadingCase = true;
    this.http
      .get<any>(`${apiUrl}/emergency-cases/${this.incidentNumber}`)
      .subscribe({
        next: (caseData) => {
          this.isLoadingCase = false;
          const hospitalId =
            caseData?.targetHospitalId || caseData?.TargetHospitalId;
          this.targetHospitalName =
            caseData?.targetHospitalName ||
            caseData?.TargetHospitalName ||
            '';

          this.patientName = caseData?.patientName || caseData?.PatientName || '';
          this.callerName = caseData?.callerName || caseData?.CallerName || '';
          this.callerPhone = caseData?.callerPhone || caseData?.CallerPhone || '';
          this.incidentReason = caseData?.incidentReason || caseData?.IncidentReason || '';
          this.pickupAddress = caseData?.pickupAddress || caseData?.PickupAddress || '';
          this.pickupLatitude = caseData?.pickupLatitude ?? caseData?.PickupLatitude ?? null;
          this.pickupLongitude = caseData?.pickupLongitude ?? caseData?.PickupLongitude ?? null;

          if (hospitalId) {
            this.targetHospitalId = hospitalId;
            this.bedSignalRService.joinHospitalGroup(hospitalId);
            this.resourceStore.loadAvailableBedsForHospital(hospitalId);
          } else {
            this.toast.warning(
              'Could not determine the target hospital for this incident.',
            );
          }

          this.fetchRecommendedAmbulances();
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.isLoadingCase = false;
          this.toast.error('Failed to load incident details from server.');
          console.error(err);
          this.cdr.detectChanges();
        },
      });
  }

  fetchRecommendedAmbulances(): void {
    if (!this.incidentNumber) return;
    this.isLoadingRecommendations = true;
    this.http
      .get<RecommendedAmbulance[]>(
        `${apiUrl}/emergency-cases/${this.incidentNumber}/recommended-ambulances`
      )
      .subscribe({
        next: (data) => {
          this.isLoadingRecommendations = false;
          this.recommendedAmbulances = data || [];

          // Auto-select the top recommendation if no ambulance is currently picked
          const currentVal = this.assignmentForm.get('ambulanceId')?.value;
          if (!currentVal && this.recommendedAmbulances.length > 0) {
            this.assignmentForm.patchValue({
              ambulanceId: this.recommendedAmbulances[0].id,
            });
          }
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.isLoadingRecommendations = false;
          console.warn('Could not load recommended ambulances:', err);
          this.cdr.detectChanges();
        },
      });
  }

  selectAmbulance(id: string): void {
    this.assignmentForm.patchValue({ ambulanceId: id });
    this.assignmentForm.get('ambulanceId')?.markAsDirty();
    this.assignmentForm.get('ambulanceId')?.markAsTouched();
    this.cdr.detectChanges();
  }

  onConfirmAssignment(): void {
    if (this.assignmentForm.invalid || !this.incidentNumber) {
      this.assignmentForm.markAllAsTouched();
      return;
    }

    this.isAssigning = true;

    this.http
      .post(
        `${apiUrl}/emergency-cases/${this.incidentNumber}/assign`,
        this.assignmentForm.value,
      )
      .subscribe({
        next: () => {
          this.isAssigning = false;
          this.isDispatched = true;
          this.toast.success(
            `Resources successfully assigned & dispatched to Incident #${this.incidentNumber}! Bed held as RESERVED, Ambulance DISPATCHED.`,
          );

          if (this.targetHospitalId) {
            this.resourceStore.loadAvailableBedsForHospital(
              this.targetHospitalId,
            );
          }
          this.resourceStore.loadHospitals();
          this.resourceStore.loadAmbulances();

          this.cdr.detectChanges();
        },
        error: (err) => {
          this.isAssigning = false;
          this.toast.error(
            err.error?.message || 'Failed to assign resources.',
          );
          this.cdr.detectChanges();
        },
      });
  }

  goToNewIntake(): void {
    this.router.navigate(['/dispatch']);
  }
}
