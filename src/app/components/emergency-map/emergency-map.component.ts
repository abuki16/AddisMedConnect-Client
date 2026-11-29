import {
  Component,
  Input,
  ElementRef,
  ViewChild,
  AfterViewInit,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  inject,
  NgZone,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import * as L from 'leaflet';

export interface MapHospital {
  id: string;
  name: string;
  code?: string;
  subCity?: string;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
  availableBeds?: number;
  totalBeds?: number;
  contactPhone?: string;
}

export interface MapAmbulance {
  id: string;
  plateNumber: string;
  driverName?: string;
  driverPhone?: string;
  isAvailable?: boolean;
  currentLatitude?: number | null;
  currentLongitude?: number | null;
  stationedHospitalName?: string;
}

export interface MapIncident {
  incidentNumber: string;
  patientName: string;
  incidentReason?: string;
  priority?: string | number;
  pickupAddress?: string;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  targetHospitalName?: string;
  targetHospitalLat?: number | null;
  targetHospitalLng?: number | null;
}

@Component({
  selector: 'app-emergency-map',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './emergency-map.component.html',
  styleUrls: ['./emergency-map.component.scss'],
})
export class EmergencyMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('mapContainer', { static: true }) mapContainer!: ElementRef<HTMLDivElement>;

  @Input() hospitals: MapHospital[] = [];
  @Input() ambulances: MapAmbulance[] = [];
  @Input() activeIncidents: MapIncident[] = [];
  @Input() height: string = '500px';
  @Input() showFilterBar: boolean = true;
  @Input() focusCoords?: { lat: number; lng: number; zoom?: number } | null;

  private ngZone = inject(NgZone);
  private map: L.Map | null = null;
  private hospitalLayerGroup: L.LayerGroup = L.layerGroup();
  private ambulanceLayerGroup: L.LayerGroup = L.layerGroup();
  private incidentLayerGroup: L.LayerGroup = L.layerGroup();
  private polylineLayerGroup: L.LayerGroup = L.layerGroup();
  private resizeObserver?: ResizeObserver;

  // Layer filter toggles
  showHospitals: boolean = true;
  showAmbulances: boolean = true;
  showIncidents: boolean = true;

  // Addis Ababa landmark quick-jumps
  readonly subCities = [
    { name: 'Addis Ababa (Center)', lat: 9.0222, lng: 38.7468, zoom: 12 },
    { name: 'Lideta (Tikur Anbessa)', lat: 9.0158, lng: 38.7508, zoom: 14 },
    { name: 'Bole (Airport & Hospitals)', lat: 9.0018, lng: 38.7812, zoom: 14 },
    { name: 'Gullele (St. Paul’s)', lat: 9.0583, lng: 38.7381, zoom: 14 },
    { name: 'Kirkos (Zewditu / Meskel Sq)', lat: 9.0125, lng: 38.7612, zoom: 14 },
    { name: 'Arada (Yekatit 12 / Piassa)', lat: 9.0350, lng: 38.7600, zoom: 14 },
    { name: 'Kolfe Keranio (AaBET)', lat: 9.0021, lng: 38.6912, zoom: 14 },
  ];

  selectedSubCity = this.subCities[0].name;

  ngAfterViewInit(): void {
    this.ngZone.runOutsideAngular(() => {
      this.initMap();
    });

    // Handle container resizing smoothly
    if (typeof ResizeObserver !== 'undefined' && this.mapContainer) {
      this.resizeObserver = new ResizeObserver(() => {
        this.map?.invalidateSize();
      });
      this.resizeObserver.observe(this.mapContainer.nativeElement);
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (this.map) {
      if (changes['hospitals'] || changes['ambulances'] || changes['activeIncidents']) {
        this.ngZone.runOutsideAngular(() => {
          this.renderMarkers();
        });
      }
      if (changes['focusCoords'] && this.focusCoords) {
        this.flyTo(this.focusCoords.lat, this.focusCoords.lng, this.focusCoords.zoom || 14);
      }
    }
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    if (this.map) {
      this.map.remove();
      this.map = null;
    }
  }

  private initMap(): void {
    const el = this.mapContainer.nativeElement;
    if (!el) return;

    // Default center: Addis Ababa
    const defaultCenter: L.LatLngExpression = [9.0222, 38.7468];
    const initialZoom = 12;

    this.map = L.map(el, {
      center: defaultCenter,
      zoom: initialZoom,
      zoomControl: true,
      attributionControl: true,
    });

    // 100% Free OpenStreetMap Tile Layer (Zero-cost, no API key required)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors | AddisMedConnect Telemetry',
    }).addTo(this.map);

    // Add layer groups to map
    this.hospitalLayerGroup.addTo(this.map);
    this.ambulanceLayerGroup.addTo(this.map);
    this.incidentLayerGroup.addTo(this.map);
    this.polylineLayerGroup.addTo(this.map);

    this.renderMarkers();

    // Trigger invalidateSize after initial render
    setTimeout(() => {
      this.map?.invalidateSize();
    }, 200);
  }

  private renderMarkers(): void {
    if (!this.map) return;

    this.hospitalLayerGroup.clearLayers();
    this.ambulanceLayerGroup.clearLayers();
    this.incidentLayerGroup.clearLayers();
    this.polylineLayerGroup.clearLayers();

    // 1. Render Hospitals
    if (this.showHospitals && this.hospitals.length) {
      for (const h of this.hospitals) {
        if (!h.latitude || !h.longitude) continue;

        const bedsAvail = h.availableBeds ?? 0;
        const totalBeds = h.totalBeds ?? 0;
        const bedClass = bedsAvail > 5 ? 'beds-good' : bedsAvail > 0 ? 'beds-warning' : 'beds-empty';

        const customIcon = L.divIcon({
          className: 'custom-hospital-marker',
          html: `
            <div class="hospital-pin">
              <div class="pin-symbol">🏥</div>
              <div class="pin-badge ${bedClass}">${bedsAvail} free</div>
            </div>
          `,
          iconSize: [42, 42],
          iconAnchor: [21, 38],
          popupAnchor: [0, -38],
        });

        const popupContent = `
          <div class="map-popup hospital-popup">
            <div class="popup-head">
              <span class="popup-type">HOSPITAL FACILITY</span>
              <h4 class="popup-title">${h.name}</h4>
              <p class="popup-sub">${h.subCity || 'Addis Ababa'} · ${h.address || ''}</p>
            </div>
            <div class="popup-stats">
              <div class="stat-pill ${bedClass}">
                <strong>${bedsAvail}</strong> / ${totalBeds} Beds Free
              </div>
              ${h.contactPhone ? `<div class="phone-link">📞 ${h.contactPhone}</div>` : ''}
            </div>
          </div>
        `;

        const marker = L.marker([h.latitude, h.longitude], { icon: customIcon })
          .bindPopup(popupContent, { maxWidth: 280, className: 'leaflet-custom-popup' });
        this.hospitalLayerGroup.addLayer(marker);
      }
    }

    // 2. Render Ambulances
    if (this.showAmbulances && this.ambulances.length) {
      for (const amb of this.ambulances) {
        const lat = amb.currentLatitude ?? 9.0222;
        const lng = amb.currentLongitude ?? 38.7468;
        if (!lat || !lng) continue;

        const isAvail = amb.isAvailable !== false;
        const statusClass = isAvail ? 'amb-avail' : 'amb-mission';

        const customIcon = L.divIcon({
          className: 'custom-ambulance-marker',
          html: `
            <div class="amb-pin ${statusClass}">
              <div class="amb-siren">🚑</div>
              <div class="amb-plate">${amb.plateNumber || 'AMB'}</div>
            </div>
          `,
          iconSize: [40, 40],
          iconAnchor: [20, 36],
          popupAnchor: [0, -36],
        });

        const popupContent = `
          <div class="map-popup amb-popup">
            <div class="popup-head">
              <span class="popup-type ${statusClass}">${isAvail ? 'AVAILABLE UNIT' : 'ACTIVE MISSION'}</span>
              <h4 class="popup-title">🚑 ${amb.plateNumber}</h4>
              ${amb.driverName ? `<p class="popup-sub">Driver: <strong>${amb.driverName}</strong></p>` : ''}
            </div>
            <div class="popup-details">
              <p>📍 GPS: ${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E</p>
              ${amb.stationedHospitalName ? `<p>🏥 Base: ${amb.stationedHospitalName}</p>` : ''}
            </div>
          </div>
        `;

        const marker = L.marker([lat, lng], { icon: customIcon })
          .bindPopup(popupContent, { maxWidth: 260, className: 'leaflet-custom-popup' });
        this.ambulanceLayerGroup.addLayer(marker);
      }
    }

    // 3. Render Active Incidents
    if (this.showIncidents && this.activeIncidents.length) {
      for (const inc of this.activeIncidents) {
        const pLat = inc.pickupLatitude ?? (inc.targetHospitalLat ? inc.targetHospitalLat - 0.008 : 9.0150);
        const pLng = inc.pickupLongitude ?? (inc.targetHospitalLng ? inc.targetHospitalLng + 0.010 : 38.7600);

        const customIcon = L.divIcon({
          className: 'custom-incident-marker',
          html: `
            <div class="incident-pin">
              <div class="pulse-beacon"></div>
              <div class="incident-icon">🚨</div>
            </div>
          `,
          iconSize: [36, 36],
          iconAnchor: [18, 32],
          popupAnchor: [0, -32],
        });

        const popupContent = `
          <div class="map-popup incident-popup">
            <div class="popup-head">
              <span class="popup-type prio-critical">EMERGENCY INCIDENT</span>
              <h4 class="popup-title">#${inc.incidentNumber}</h4>
              <p class="popup-sub">Patient: <strong>${inc.patientName}</strong></p>
            </div>
            <div class="popup-details">
              <p>⚠️ ${inc.incidentReason || 'Acute Emergency'}</p>
              ${inc.targetHospitalName ? `<p>🎯 Target: <strong>${inc.targetHospitalName}</strong></p>` : ''}
            </div>
          </div>
        `;

        const marker = L.marker([pLat, pLng], { icon: customIcon })
          .bindPopup(popupContent, { maxWidth: 260, className: 'leaflet-custom-popup' });
        this.incidentLayerGroup.addLayer(marker);

        // Draw visual route line from incident to hospital if available
        if (inc.targetHospitalLat && inc.targetHospitalLng) {
          const polyline = L.polyline(
            [
              [pLat, pLng],
              [inc.targetHospitalLat, inc.targetHospitalLng],
            ],
            {
              color: '#dc2626',
              weight: 3,
              opacity: 0.75,
              dashArray: '6, 8',
            },
          );
          this.polylineLayerGroup.addLayer(polyline);
        }
      }
    }
  }

  toggleLayer(layer: 'hospitals' | 'ambulances' | 'incidents'): void {
    if (layer === 'hospitals') {
      this.showHospitals = !this.showHospitals;
    } else if (layer === 'ambulances') {
      this.showAmbulances = !this.showAmbulances;
    } else if (layer === 'incidents') {
      this.showIncidents = !this.showIncidents;
    }
    this.renderMarkers();
  }

  onSubCityChange(subCityName: string): void {
    const target = this.subCities.find((s) => s.name === subCityName);
    if (target && this.map) {
      this.flyTo(target.lat, target.lng, target.zoom);
    }
  }

  resetView(): void {
    this.selectedSubCity = this.subCities[0].name;
    this.flyTo(9.0222, 38.7468, 12);
  }

  flyTo(lat: number, lng: number, zoom = 14): void {
    this.map?.flyTo([lat, lng], zoom, {
      duration: 1.2,
      easeLinearity: 0.25,
    });
  }
}
