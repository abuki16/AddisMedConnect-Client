import {
  Component,
  OnInit,
  OnDestroy,
  ChangeDetectorRef,
  NgZone,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import * as signalR from '@microsoft/signalr';
import { AuthService } from '../../core/auth.service';
import { ToastService } from '../../core/toast.service';
import { apiUrl, hubUrl } from '../../core/api.config';
import { ProfileMenuComponent } from '../../components/profile-menu/profile-menu.component';

export interface VitalMetrics {
  bp?: string;
  hr?: string;
  rr?: string;
  spo2?: string;
  temp?: string;
  avpu?: string;
  other?: string[];
}

export interface ParsedClinicalInfo {
  chiefComplaint: string;
  vitals: VitalMetrics;
  hasVitals: boolean;
  triageNotes?: string;
}

export interface AdmittedCase {
  incidentNumber: string;
  patientName: string;
  incidentReason: string;
  bedNumber?: string;
  createdAt: string;
  status: string;
  assignedBedId?: string;
  priority?: string | number;
  pickupAddress?: string;
  callerName?: string;
  callerPhone?: string;
  parsedClinical?: ParsedClinicalInfo;
}

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ProfileMenuComponent],
  templateUrl: './discharge-clerk.component.html',
  styleUrl: './discharge-clerk.component.scss',
})
export class DischargeClerkComponent implements OnInit, OnDestroy {
  public auth = inject(AuthService);
  private toast = inject(ToastService);
  private http = inject(HttpClient);
  private ngZone = inject(NgZone);
  private changeDetector = inject(ChangeDetectorRef);

  cases: AdmittedCase[] = [];
  hospitals: any[] = [];
  selectedHospitalId = '';
  loading = true;
  dischargingIncident = '';
  isRealtimeConnected = false;

  // Discharge modal state
  selectedCaseForDischarge: AdmittedCase | null = null;
  dischargeDisposition = 'Discharged Home (Recovered)';
  dischargeNotes = '';
  referralHospitalName = '';

  readonly dispositionOptions = [
    'Discharged Home (Recovered)',
    'Referred to Tertiary / Specialized Hospital',
    'Transferred to Inpatient General Ward',
    'Discharged with Outpatient Follow-up',
    'Deceased',
  ];

  private loadRequestId = 0;
  private hubConnection?: signalR.HubConnection;

  ngOnInit(): void {
    const user = this.auth.user();
    this.selectedHospitalId = user?.hospitalId || '';

    if (user?.role === 'SystemAdmin') {
      this.http.get<any[]>(`${apiUrl}/hospitals`).subscribe({
        next: (rows) => {
          this.hospitals = rows || [];
          if (!this.selectedHospitalId && this.hospitals.length > 0) {
            this.selectedHospitalId = this.hospitals[0].id;
          }
          this.load();
          this.setupSignalR();
        },
        error: () => {
          this.load();
          this.setupSignalR();
        },
      });
    } else {
      this.load();
      this.setupSignalR();
    }
  }

  ngOnDestroy(): void {
    if (this.hubConnection) {
      this.hubConnection.stop().catch(() => {});
    }
  }

  private setupSignalR(): void {
    const hub = `${hubUrl}/emergency`;
    this.hubConnection = new signalR.HubConnectionBuilder()
      .withUrl(hub, { withCredentials: false })
      .withAutomaticReconnect()
      .build();

    this.hubConnection
      .start()
      .then(() => {
        this.ngZone.run(() => {
          this.isRealtimeConnected = true;
          this.changeDetector.detectChanges();

          this.hubConnection?.on('QueueUpdated', () => {
            this.load();
          });
          this.hubConnection?.on('ReceiveEmergencyDispatch', () => {
            this.load();
          });
          this.hubConnection?.on('MetricsUpdated', () => {
            this.load();
          });
        });
      })
      .catch((err) => {
        this.ngZone.run(() => {
          this.isRealtimeConnected = false;
          console.warn('Discharge Clerk SignalR connection failed:', err);
        });
      });
  }

  load(): void {
    const hospitalId =
      this.selectedHospitalId || this.auth.user()?.hospitalId;

    if (!hospitalId) {
      this.render(() => {
        this.loading = false;
        this.toast.error('Your account is not assigned to a hospital.');
      });
      return;
    }

    const requestId = ++this.loadRequestId;
    this.loading = true;
    this.changeDetector.detectChanges();

    this.http
      .get<AdmittedCase[]>(
        `${apiUrl}/emergency-cases/hospital/${hospitalId}/active`,
      )
      .subscribe({
        next: (rows) => {
          this.render(() => {
            if (requestId !== this.loadRequestId) return;
            const data = rows || [];
            this.cases = data
              .filter(
                (c) =>
                  (c.status === 'Admitted' || c.status === 'Dispatched') &&
                  !!c.assignedBedId,
              )
              .map((c) => ({
                ...c,
                parsedClinical: this.parseClinicalInfo(c.incidentReason),
              }))
              .sort(
                (a, b) =>
                  new Date(b.createdAt).getTime() -
                  new Date(a.createdAt).getTime(),
              );
            this.loading = false;
          });
        },
        error: (error) => {
          this.render(() => {
            if (requestId !== this.loadRequestId) return;
            this.loading = false;
            const msg =
              error.error?.message || 'Could not load admitted cases.';
            this.toast.error(msg);
          });
        },
      });
  }

  parseClinicalInfo(rawReason: string = ''): ParsedClinicalInfo {
    let reasonText = rawReason || '';
    const vitals: VitalMetrics = { other: [] };
    let hasVitals = false;
    let triageNotes: string | undefined;

    // Extract [Vitals: ...]
    const vitalsMatch = reasonText.match(/\[Vitals:\s*([^\]]+)\]/i);
    if (vitalsMatch && vitalsMatch[1]) {
      hasVitals = true;
      const vitalsStr = vitalsMatch[1].trim();
      const segments = vitalsStr.split('|').map((s) => s.trim());

      for (const seg of segments) {
        if (/^BP:/i.test(seg)) {
          vitals.bp = seg.replace(/^BP:\s*/i, '');
        } else if (/^HR:/i.test(seg)) {
          vitals.hr = seg.replace(/^HR:\s*/i, '');
        } else if (/^RR:/i.test(seg)) {
          vitals.rr = seg.replace(/^RR:\s*/i, '');
        } else if (/^SpO2:/i.test(seg)) {
          vitals.spo2 = seg.replace(/^SpO2:\s*/i, '');
        } else if (/^Temp:/i.test(seg)) {
          vitals.temp = seg.replace(/^Temp:\s*/i, '');
        } else if (/^AVPU:/i.test(seg)) {
          vitals.avpu = seg.replace(/^AVPU:\s*/i, '');
        } else if (seg) {
          vitals.other?.push(seg);
        }
      }
    }

    // Extract [Triage: ...]
    const triageMatch = reasonText.match(/\[Triage:\s*([^\]]+)\]/i);
    if (triageMatch && triageMatch[1]) {
      triageNotes = triageMatch[1].trim();
    }

    // Clean Chief Complaint by removing the tags
    let cleanChiefComplaint = reasonText
      .replace(/\[Vitals:[^\]]*\]/gi, '')
      .replace(/\[Triage:[^\]]*\]/gi, '')
      .replace(/^[\s|]+|[\s|]+$/g, '')
      .replace(/\|\s*\|/g, '|')
      .trim();

    if (!cleanChiefComplaint) {
      cleanChiefComplaint = 'Emergency Admission';
    }

    return {
      chiefComplaint: cleanChiefComplaint,
      vitals,
      hasVitals,
      triageNotes,
    };
  }

  getPriorityLabel(priority: string | number = ''): string {
    const p = String(priority).toLowerCase();
    if (p.includes('red') || p === '2') return 'Critical (Red)';
    if (p.includes('green') || p === '0') return 'Non-Urgent (Green)';
    return 'Urgent (Yellow)';
  }

  getPriorityClass(priority: string | number = ''): string {
    const p = String(priority).toLowerCase();
    if (p.includes('red') || p === '2') return 'prio-red';
    if (p.includes('green') || p === '0') return 'prio-green';
    return 'prio-yellow';
  }

  openDischargeModal(caseItem: AdmittedCase): void {
    this.selectedCaseForDischarge = caseItem;
    this.dischargeDisposition = 'Discharged Home (Recovered)';
    this.dischargeNotes = `Patient ${caseItem.patientName} evaluated; condition stabilized. Bed ${
      caseItem.bedNumber || 'held'
    } cleared for emergency intake.`;
    this.referralHospitalName = '';
  }

  closeDischargeModal(): void {
    this.selectedCaseForDischarge = null;
  }

  confirmDischarge(): void {
    if (!this.selectedCaseForDischarge) return;

    const caseItem = this.selectedCaseForDischarge;
    this.dischargingIncident = caseItem.incidentNumber;
    this.changeDetector.detectChanges();

    this.http
      .post<void>(
        `${apiUrl}/emergency-cases/${caseItem.incidentNumber}/discharge`,
        {
          disposition: this.dischargeDisposition,
          notes: this.dischargeNotes,
        },
      )
      .subscribe({
        next: () => {
          this.render(() => {
            this.toast.success(
              `Patient ${caseItem.patientName} (${caseItem.incidentNumber}) discharged. Bed ${
                caseItem.bedNumber || 'assignment'
              } is now available!`,
            );
            this.dischargingIncident = '';
            this.selectedCaseForDischarge = null;
            this.load();
          });
        },
        error: (error) => {
          this.render(() => {
            this.dischargingIncident = '';
            const msg =
              error.error?.message || 'Could not close this admission.';
            this.toast.error(msg);
          });
        },
      });
  }

  private render(update: () => void): void {
    this.ngZone.run(() => {
      update();
      this.changeDetector.detectChanges();
    });
  }
}