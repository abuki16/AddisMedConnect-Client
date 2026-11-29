import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  signal,
  ElementRef,
  HostListener,
  ChangeDetectorRef,
  NgZone,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import * as signalR from '@microsoft/signalr';
import { AuthService } from '../../core/auth.service';
import { ToastService } from '../../core/toast.service';
import { apiUrl, hubUrl } from '../../core/api.config';

export interface SupportTicket {
  id: string;
  fullName: string;
  contactInfo: string;
  requestedRole: string;
  hospitalFacility: string;
  message: string;
  status: string;
  createdAt: string;
  resolvedAt?: string;
}

@Component({
  selector: 'app-notification-bell',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="bell-wrapper" *ngIf="auth.user()?.role === 'SystemAdmin'">
      <button
        type="button"
        class="bell-btn"
        (click)="toggleMenu()"
        [attr.aria-expanded]="isOpen()"
        title="Helpdesk & Issue Reports"
      >
        <span class="bell-icon">🔔</span>
        <span class="unread-pill" *ngIf="pendingCount() > 0">
          {{ pendingCount() }}
        </span>
      </button>

      <!-- DROPDOWN INBOX -->
      <div class="bell-dropdown" *ngIf="isOpen()" (click)="$event.stopPropagation()">
        <div class="dropdown-header">
          <div class="header-title">
            <span class="header-icon">📬</span>
            <div>
              <strong>Helpdesk & Issue Reports</strong>
              <small>{{ pendingCount() }} pending reports</small>
            </div>
          </div>
          <button type="button" class="btn-refresh" (click)="loadTickets()" title="Refresh">
            🔄
          </button>
        </div>

        <div class="tickets-list">
          <div class="empty-state" *ngIf="tickets().length === 0">
            <span class="empty-icon">✨</span>
            <p>No support requests or problem reports pending.</p>
          </div>

          <div
            class="ticket-card"
            *ngFor="let t of tickets()"
            [class.resolved]="t.status === 'Resolved'"
          >
            <div class="ticket-header">
              <div class="ticket-user">
                <strong>{{ t.fullName }}</strong>
                <span class="ticket-contact">{{ t.contactInfo }}</span>
              </div>
              <span class="role-badge">{{ t.requestedRole }}</span>
            </div>

            <div class="ticket-meta">
              <span class="facility-tag">🏥 {{ t.hospitalFacility }}</span>
              <span class="time-tag">⏱️ {{ t.createdAt | date:'shortTime' }}</span>
            </div>

            <p class="ticket-msg" *ngIf="t.message">
              "{{ t.message }}"
            </p>

            <div class="ticket-actions" *ngIf="t.status === 'Pending'">
              <button
                type="button"
                class="btn-resolve"
                (click)="resolveTicket(t)"
                title="Mark this inquiry as resolved"
              >
                ✓ Mark Resolved
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .bell-wrapper {
        position: relative;
        display: inline-block;
      }

      .bell-btn {
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.15);
        color: #ffffff;
        width: 40px;
        height: 40px;
        border-radius: 10px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        position: relative;
        transition: all 0.2s ease;

        &:hover {
          background: rgba(255, 255, 255, 0.18);
          transform: translateY(-1px);
        }

        .bell-icon {
          font-size: 1.15rem;
          line-height: 1;
        }

        .unread-pill {
          position: absolute;
          top: -4px;
          right: -4px;
          background: #ef4444;
          color: #ffffff;
          font-size: 0.65rem;
          font-weight: 800;
          padding: 2px 6px;
          border-radius: 999px;
          box-shadow: 0 0 8px rgba(239, 68, 68, 0.8);
          border: 1px solid #ffffff;
        }
      }

      .bell-dropdown {
        position: absolute;
        top: calc(100% + 8px);
        right: 0;
        width: 360px;
        max-width: 90vw;
        background: #ffffff;
        color: #0f172a;
        border-radius: 14px;
        box-shadow: 0 15px 35px rgba(0, 0, 0, 0.25), 0 0 0 1px rgba(0, 0, 0, 0.08);
        z-index: 1000;
        overflow: hidden;
        animation: dropSlide 0.2s cubic-bezier(0.16, 1, 0.3, 1);
      }

      .dropdown-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 0.85rem 1rem;
        background: #f8fafc;
        border-bottom: 1px solid #e2e8f0;

        .header-title {
          display: flex;
          align-items: center;
          gap: 0.6rem;

          .header-icon {
            font-size: 1.2rem;
          }

          strong {
            display: block;
            font-size: 0.82rem;
            color: #0f172a;
          }

          small {
            font-size: 0.7rem;
            color: #007c75;
            font-weight: 600;
          }
        }

        .btn-refresh {
          background: none;
          border: none;
          font-size: 0.9rem;
          cursor: pointer;
          opacity: 0.7;
          transition: opacity 0.2s;

          &:hover {
            opacity: 1;
          }
        }
      }

      .tickets-list {
        max-height: 420px;
        overflow-y: auto;
        padding: 0.6rem;
        display: flex;
        flex-direction: column;
        gap: 0.6rem;
      }

      .empty-state {
        text-align: center;
        padding: 2rem 1rem;
        color: #64748b;

        .empty-icon {
          font-size: 1.8rem;
          display: block;
          margin-bottom: 0.4rem;
        }

        p {
          margin: 0;
          font-size: 0.8rem;
        }
      }

      .ticket-card {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        padding: 0.75rem;
        transition: all 0.15s ease;

        &:hover {
          background: #ffffff;
          border-color: #cbd5e1;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
        }

        &.resolved {
          opacity: 0.6;
        }

        .ticket-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 0.5rem;
          margin-bottom: 0.35rem;

          .ticket-user {
            strong {
              display: block;
              font-size: 0.85rem;
              color: #0f172a;
            }

            .ticket-contact {
              font-size: 0.72rem;
              color: #007c75;
              font-weight: 600;
            }
          }

          .role-badge {
            background: #e0f2fe;
            color: #0369a1;
            font-size: 0.65rem;
            font-weight: 700;
            padding: 2px 7px;
            border-radius: 999px;
          }
        }

        .ticket-meta {
          display: flex;
          justify-content: space-between;
          font-size: 0.7rem;
          color: #64748b;
          margin-bottom: 0.4rem;
        }

        .ticket-msg {
          font-size: 0.75rem;
          color: #334155;
          font-style: italic;
          background: #ffffff;
          border: 1px solid #f1f5f9;
          padding: 0.4rem 0.6rem;
          border-radius: 6px;
          margin: 0 0 0.5rem;
          line-height: 1.35;
        }

        .ticket-actions {
          display: flex;
          gap: 0.4rem;
          border-top: 1px solid #e2e8f0;
          padding-top: 0.5rem;

          button {
            flex: 1;
            padding: 0.35rem 0.5rem;
            border-radius: 6px;
            font-size: 0.72rem;
            font-weight: 700;
            cursor: pointer;
            transition: all 0.15s ease;
          }

          .btn-provision {
            background: #007c75;
            color: #ffffff;
            border: 1px solid #005f5a;

            &:hover {
              background: #005f5a;
            }
          }

          .btn-resolve {
            background: #ffffff;
            color: #475569;
            border: 1px solid #cbd5e1;

            &:hover {
              background: #f1f5f9;
              color: #0f172a;
            }
          }
        }
      }

      @keyframes dropSlide {
        from {
          opacity: 0;
          transform: translateY(-8px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }
    `,
  ],
})
export class NotificationBellComponent implements OnInit, OnDestroy {
  public auth = inject(AuthService);
  private toast = inject(ToastService);
  private http = inject(HttpClient);
  private router = inject(Router);
  private elRef = inject(ElementRef);
  private cdr = inject(ChangeDetectorRef);
  private zone = inject(NgZone);

  readonly isOpen = signal(false);
  readonly tickets = signal<SupportTicket[]>([]);
  readonly pendingCount = signal<number>(0);

  private hubConnection?: signalR.HubConnection;

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    if (!this.elRef.nativeElement.contains(event.target)) {
      this.isOpen.set(false);
    }
  }

  ngOnInit(): void {
    if (this.auth.user()?.role === 'SystemAdmin') {
      this.loadTickets();
      this.initSignalR();
    }
  }

  ngOnDestroy(): void {
    if (this.hubConnection) {
      this.hubConnection.stop().catch(() => {});
    }
  }

  toggleMenu(): void {
    this.isOpen.update((v) => !v);
  }

  loadTickets(): void {
    this.http.get<SupportTicket[]>(`${apiUrl}/support/requests`).subscribe({
      next: (data) => {
        const list = data || [];
        this.tickets.set(list);
        this.pendingCount.set(list.filter((t) => t.status === 'Pending').length);
        this.cdr.markForCheck();
      },
      error: () => {},
    });
  }

  initSignalR(): void {
    this.hubConnection = new signalR.HubConnectionBuilder()
      .withUrl(`${hubUrl}/emergency`, {
        accessTokenFactory: () => this.auth.token || '',
      })
      .withAutomaticReconnect()
      .build();

    this.hubConnection.on('NewSupportRequest', (ticket: SupportTicket) => {
      this.zone.run(() => {
        this.toast.info(
          `📩 New Support / Problem Report: ${ticket.fullName} (${ticket.requestedRole})`,
          8000
        );
        this.loadTickets();
      });
    });

    this.hubConnection.start().catch(() => {});
  }

  provisionUser(ticket: SupportTicket): void {
    this.isOpen.set(false);
    this.router.navigate(['/admin/users'], {
      queryParams: {
        name: ticket.fullName,
        contact: ticket.contactInfo,
        role: ticket.requestedRole,
      },
    });
  }

  resolveTicket(ticket: SupportTicket): void {
    this.http
      .put(`${apiUrl}/support/requests/${ticket.id}/status`, { status: 'Resolved' })
      .subscribe({
        next: () => {
          this.toast.success(`Support request from ${ticket.fullName} marked as resolved.`);
          this.loadTickets();
        },
        error: () => {
          this.toast.error('Failed to update support status.');
        },
      });
  }
}
