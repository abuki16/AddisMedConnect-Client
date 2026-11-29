# AddisMedConnect

[![Live Demo](https://img.shields.io/badge/Live_Demo-addismedconnect.netlify.app-007c75?style=flat-square)](https://addismedconnect.netlify.app)
[![Angular](https://img.shields.io/badge/Angular-v19-DD0031?style=flat-square&logo=angular&logoColor=white)](https://angular.dev/)
[![.NET](https://img.shields.io/badge/.NET-10.0-512BD4?style=flat-square&logo=dotnet&logoColor=white)](https://dotnet.microsoft.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-316192?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![SignalR](https://img.shields.io/badge/SignalR-WebSockets-007c75?style=flat-square)](https://dotnet.microsoft.com/apps/aspnet/signalr)
[![Netlify](https://img.shields.io/badge/Hosting-Netlify-00C7B7?style=flat-square&logo=netlify&logoColor=white)](https://www.netlify.com/)
[![Render](https://img.shields.io/badge/Backend-Render-46E3B7?style=flat-square&logo=render&logoColor=white)](https://render.com/)

A real-time metropolitan emergency medical dispatch, bed coordination, and ambulance telemetry platform built for the Addis Ababa healthcare network. The system connects the national **907 Emergency Hotline** with major referral hospitals to eliminate ambulance diversions, ensure pre-arrival bed reservations, and accelerate clinical triage.

---

## Live Deployments

- **Web Application**: [https://addismedconnect.netlify.app](https://addismedconnect.netlify.app)
- **Backend API Engine**: [https://addismedconnect-server.onrender.com](https://addismedconnect-server.onrender.com)
- **Interactive API Documentation**: [https://addismedconnect-server.onrender.com/scalar/v1](https://addismedconnect-server.onrender.com/scalar/v1)

---

## Core Capabilities

- **Centralized 907 Dispatch (`/dispatch`)**: Emergency call intake with caller sub-city geocoding, triage categorization (Red/Yellow/Green), and automated closest hospital bed reservation.
- **Resource Assignment (`/assign-resources/:incidentNumber`)**: Real-time matching between active emergency incidents, nearby available trauma beds, and nearest ready ambulance units.
- **Clinical Triage Station (`/triage`)**: Hospital intake interface utilizing WHO/ETAT protocols with dynamic vital sign recording (BP, Pulse, SpO2, RR, AVPU) and direct bed admission.
- **Ambulance Telemetry Console (`/driver`)**: Driver portal providing simulated satellite GPS tracking across the Addis Ababa plateau (2,355m ASL), turn-by-turn routing, and live transit state updates (`Dispatched` → `InTransit` → `ArrivedAtTriage`).
- **Discharge & Bed Flow (`/discharge`)**: Patient discharge management and bed sanitization lifecycle tracking (`Occupied` → `Cleaning` → `Available`).
- **Administrative Governance (`/admin`)**: Network-wide oversight of referral hospitals, wards, bed inventories, ambulance fleet allocations, staff provisioning, and an authenticated staff support ticket inbox.

---

## Frontend Architecture

The client application is built with modern Angular using standalone components and clean reactive patterns:

```
src/app/
├── core/              # Auth state, guards, HTTP interceptors, API configuration, toast notifications
├── features/          # Domain-specific modules (Emergency call intake, resource assignment)
├── pages/             # Route-level views (Login, Dispatch, Triage, Driver, Discharge, Admin)
│   ├── login/         # Modular 3-file landing page (login.component.ts, .html, .scss)
│   ├── admin/         # Hospital, user, bed, and fleet management consoles
│   ├── driver/        # Mobile-ready driver GPS telemetry screen
│   └── triage/        # Clinical vitals intake and ward admission board
└── environments/      # Environment-specific API & SignalR hub endpoints
```

### Key Technical Implementations:
- **Angular Signals & Reactive Forms**: Fine-grained reactive UI updates without unnecessary change detection cycles.
- **Bi-Directional WebSockets**: Direct integration with `@microsoft/signalr` hubs (`/hubs/beds`, `/hubs/emergency`) for sub-second updates across all connected stations.
- **Leaflet GIS Integration**: Interactive maps rendering hospital coordinates and vehicle paths across Addis Ababa.
- **Role-Based Guards**: Strict route protection via `roleGuard` ensuring staff can only access their designated operational console.
- **Responsive Layout**: Designed with CSS Grid and Flexbox to support phone screens for drivers, tablets for bedside nurses, and multi-monitor layouts for central dispatchers.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend Framework** | Angular (Standalone Components, Signals, Router) |
| **UI Components & Styles** | Angular Material, SCSS, Material Symbols |
| **Mapping & GIS** | Leaflet, OpenStreetMap tiles |
| **Real-Time Client** | `@microsoft/signalr` |
| **Backend Framework** | ASP.NET Core (.NET 10 Web API, Clean Architecture) |
| **Database & ORM** | PostgreSQL 16, Entity Framework Core 10 |
| **Authentication & Security**| JWT Bearer Tokens, Role-Based Access Control, Rate Limiting |
| **Deployment & CI/CD** | Netlify (SPA Routing via `netlify.toml`), Render (Docker) |

---

## Local Development Setup

### Prerequisites
- Node.js (v20 or v22)
- npm (v10+)
- Angular CLI (`npm install -g @angular/cli`)

### Quickstart
```bash
# 1. Clone the repository
git clone https://github.com/abuki16/AddisMedConnect-Client.git
cd AddisMedConnect-Client

# 2. Install dependencies
npm install

# 3. Start local development server
npm start
```

The application runs locally at `http://localhost:4200/`.

---

## Security & Access Control

Access to operational portals requires institutional credentials provisioned by authorized facility administrators. All API requests pass through token-based authentication with claims validation, and sensitive endpoints are protected by server-side rate limiters.

---

## Author

Developed by **Sultan Husen**  
GitHub: [@abuki16](https://github.com/abuki16)
