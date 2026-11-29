# 🚑 AddisMedConnect — Metropolitan Emergency Medical & Bed Coordination Grid

[![Angular](https://img.shields.io/badge/Angular-DD0031?style=for-the-badge&logo=angular&logoColor=white)](https://angular.dev/)
[![.NET 10](https://img.shields.io/badge/.NET_10-512BD4?style=for-the-badge&logo=dotnet&logoColor=white)](https://dotnet.microsoft.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![SignalR](https://img.shields.io/badge/SignalR-Real--Time_WebSockets-007c75?style=for-the-badge&logo=socketdotio&logoColor=white)](https://dotnet.microsoft.com/apps/aspnet/signalr)
[![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)
[![Netlify](https://img.shields.io/badge/Netlify-00C7B7?style=for-the-badge&logo=netlify&logoColor=white)](https://www.netlify.com/)
[![Render](https://img.shields.io/badge/Render-46E3B7?style=for-the-badge&logo=render&logoColor=white)](https://render.com/)

> **AddisMedConnect** is a real-time, metropolitan-scale emergency medical dispatch, trauma bed coordination, and ambulance telemetry platform built for the Addis Ababa healthcare ecosystem. It bridges the national **907 Emergency Hotline** with major referral hospitals to eliminate patient diversion, reduce intake wait times, and maximize ICU bed utilization.

---

## 📌 Executive Summary & Real-World Impact

In large metropolitan healthcare systems like Addis Ababa, emergency response delays frequently lead to preventable patient mortality. Traditional coordination relies on slow phone trees, resulting in ambulances arriving at facilities with zero available ICU or trauma beds.

**AddisMedConnect solves this through a unified digital grid:**
- **Zero-Delay Bed Reservation**: The 907 Dispatcher locks an emergency or ICU bed at the closest capable hospital the moment the call is triaged.
- **Satellite Fleet Telemetry**: Live GPS tracking adapted for the Addis Ababa plateau elevation (2,355m ASL) with automated ETA calculations.
- **ETAT Standardized Clinical Triage**: Emergency Triage Assessment and Treatment intake protocols with real-time vital sign charting.
- **Accelerated Bed Turnover**: Digital discharge workflows with sanitization lifecycle tracking (`Occupied` $\rightarrow$ `Cleaning` $\rightarrow$ `Available`).

---

## 🏗️ System Architecture

The platform is designed following **Enterprise Clean Architecture** and reactive front-end principles:

```
AddisMedConnect/
├── AddisMedConnect.Api/             # ASP.NET Core 10 Web API, SignalR Hubs, Rate Limiting
├── AddisMedConnect.Application/     # CQRS/Service Layer, Business Rules, DTOs, Validation
├── AddisMedConnect.Domain/          # Core Domain Entities, Enums (UserRole, BedStatus)
├── AddisMedConnect.Infrastructure/  # EF Core, PostgreSQL Persistence, Migrations, HybridCache
└── AddisMedConnect-client/          # Angular 19 SPA, Standalone Components, Signals, SCSS
```

### High-Level Data Flow:
```mermaid
flowchart LR
    Caller([Citizen / Caller]) -->|Dials 907| Dispatcher[907 Central Dispatcher]
    Dispatcher -->|Reserve Bed & Dispatch| Backend[(ASP.NET Core 10 API)]
    Backend <-->|SignalR WebSockets| Triage[Hospital Triage Nurse]
    Backend <-->|GPS Telemetry| Fleet[Ambulance Crew]
    Backend <-->|Turnaround State| Discharge[Discharge Clerk]
    Backend --> DB[(PostgreSQL Database)]
```

---

## 🧑‍⚕️ Role-Based Operational Workflows

The system enforces strict **Role-Based Access Control (RBAC)** across five distinct institutional personas:

| Role | Operational Scope | Key Capabilities |
| :--- | :--- | :--- |
| **🚨 907 Dispatcher** | Metropolitan Intake | Call intake, patient priority categorization (Red/Yellow/Green), automated closest hospital bed lock, unit assignment. |
| **🩺 Triage Nurse** | Hospital Emergency Department | Real-time arrival notifications, ETAT clinical intake, dynamic vital signs tracking (BP, HR, SpO2, RR, AVPU), direct bed admission. |
| **🚑 Ambulance Driver** | Fleet Telemetry | Real-time GPS coordinate broadcasts, plateau altitude tracking, turn-by-turn routing to receiving facility. |
| **📋 Discharge Clerk** | Bed Flow Optimization | Discharge summary logging, rapid bed clearing, sanitization handoff to environmental services. |
| **🛡️ System / Hospital Admin** | Governance & Registry | Referral hospital management, user provisioning, real-time telemetry audit logs, authenticated staff issue ticket review. |

---

## 🔑 Demo Credentials for Reviewers

Hiring teams and evaluators can test any operational workflow using these pre-seeded institutional accounts:

| Role | Email / Staff ID | Password | Portal View |
| :--- | :--- | :--- | :--- |
| **907 Dispatcher** | `dispatcher@addismedconnect.et` | `ChangeMe123!` | Incident Dispatch Console & City Map |
| **Triage Nurse** | `triage@addismedconnect.et` | `ChangeMe123!` | Clinical Intake & Live Bed Grid |
| **Ambulance Driver** | `driver@addismedconnect.et` | `ChangeMe123!` | GPS Telemetry & Navigation Panel |
| **Discharge Clerk** | `discharge@addismedconnect.et` | `ChangeMe123!` | Bed Flow & Sanitation Turnover Queue |
| **System Admin** | `admin@addismedconnect.et` | `ChangeMe123!` | Executive Oversight & Support Tickets |

---

## ⚡ Technical Highlights & Best Practices

- **Reactive State & Signals**: Built using modern Angular Signals and Reactive Forms with real-time UI synchronization.
- **WebSocket Streaming**: Powered by ASP.NET Core SignalR (`/hubs/beds`, `/hubs/emergency`) for sub-second citywide updates.
- **Enterprise Security**:
  - PBKDF2 Password Hashing with salt.
  - JWT Authentication with claims-based authorization.
  - Rate Limiting via `Microsoft.AspNetCore.RateLimiting` (Fixed window on auth to prevent credential stuffing; token bucket on API).
  - Progressive Account Lockout with auto-unlocking security countdowns.
  - Structured Security Headers (`nosniff`, `DENY` framing, strict referrer policies).
- **Two-Level Hybrid Caching**: In-memory L1 cache + L2 serialization via `Microsoft.Extensions.Caching.Hybrid` to protect database queries under emergency spikes.

---

## 🚀 Local Development Setup

### Prerequisites
- Node.js (v20+ or v24)
- .NET 10 SDK
- PostgreSQL (v15+)

### 1. Clone Repositories
```bash
git clone https://github.com/your-username/AddisMedConnect.git
git clone https://github.com/your-username/AddisMedConnect-client.git
```

### 2. Run the Backend API
```bash
cd AddisMedConnect/AddisMedConnect.Api
dotnet restore
dotnet run
```
*API runs at `http://localhost:5000` or `https://localhost:5001`. Migrations and hospital seed data run automatically on startup.*

### 3. Run the Frontend Client
```bash
cd AddisMedConnect-client
npm install
npm start
```
*Web app runs at `http://localhost:4200/`.*

---

## 🌐 Production Deployment

- **Frontend**: Deployed on **Netlify** with automated SPA rewrite rules (`netlify.toml`).
- **Backend**: Containerized via multi-stage **Docker** build and deployed on **Render**.
- **Database**: Managed **PostgreSQL** on Render with automatic EF Core schema synchronization.

---

## 📄 License & Attribution

Designed and developed for the **Addis Ababa Health Bureau** emergency medical services modernization initiative.
Developed by **Sultan Husen** · [GitHub](https://github.com/your-username) · [LinkedIn](https://linkedin.com)
