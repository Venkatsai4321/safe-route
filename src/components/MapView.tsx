import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { LatLng, RouteOption, SafetyReport } from '../types/saferoute';

interface MapViewProps {
  center: LatLng;
  height?: number | string;
  userLocation?: LatLng | null;
  origin?: LatLng | null;
  destination?: LatLng | null;
  routes?: RouteOption[];
  selectedRouteId?: string | null;
  reports?: SafetyReport[];
  onMapClick?: (coords: LatLng) => void;
  onSelectRoute?: (routeId: string) => void;
  topBadge?: React.ReactNode;
}

function getRouteColor(route: RouteOption): string {
  if (route.riskTier === 'safe') return '#10b981';
  if (route.riskTier === 'moderate') return '#f59e0b';
  return '#ef4444';
}

function getReportColor(report: SafetyReport): string {
  if (report.category === 'safe_haven') return '#10b981';
  if (report.severity === 'high') return '#ef4444';
  if (report.severity === 'medium') return '#f59e0b';
  return '#3b82f6';
}

function createPinIcon(color: string, label: string): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `<div style="width:28px;height:28px;border-radius:50%;background:${color};border:2.5px solid #ffffff;color:#fff;font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.3);">${label}</div>`,
  });
}

export const MapView: React.FC<MapViewProps> = ({
  center,
  height,
  userLocation,
  origin,
  destination,
  routes = [],
  selectedRouteId,
  reports = [],
  onMapClick,
  onSelectRoute,
  topBadge,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onMapClickRef = useRef(onMapClick);
  const onSelectRouteRef = useRef(onSelectRoute);

  onMapClickRef.current = onMapClick;
  onSelectRouteRef.current = onSelectRoute;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom: 13,
      zoomControl: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const group = L.layerGroup().addTo(map);
    map.on('click', (e: L.LeafletMouseEvent) => {
      onMapClickRef.current?.({ lat: e.latlng.lat, lng: e.latlng.lng });
    });

    mapRef.current = map;
    layerGroupRef.current = group;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints: Array<[number, number]> = [];

    // Draw routes (unselected first, selected last so it stays on top)
    const orderedRoutes = [...routes].sort((a, b) => {
      if (a.id === selectedRouteId) return 1;
      if (b.id === selectedRouteId) return -1;
      return 0;
    });

    for (const route of orderedRoutes) {
      const isSelected = route.id === selectedRouteId;
      const latLngs = route.coordinates.map(
        (c) => [c.lat, c.lng] as [number, number],
      );
      latLngs.forEach((pt) => boundsPoints.push(pt));

      const line = L.polyline(latLngs, {
        color: getRouteColor(route),
        weight: isSelected ? 6 : 4,
        opacity: isSelected ? 0.95 : 0.45,
        dashArray: isSelected ? undefined : '6, 8',
      });
      line.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        onSelectRouteRef.current?.(route.id);
      });
      line.addTo(group);
    }

    // Draw safety report pins
    for (const report of reports) {
      const color = getReportColor(report);
      const symbol =
        report.category === 'safe_haven'
          ? '✓'
          : report.severity === 'high'
            ? '!'
            : '•';
      const marker = L.marker([report.latitude, report.longitude], {
        icon: createPinIcon(color, symbol),
      });
      marker.bindPopup(
        `<div style="min-width:160px;font-family:sans-serif;">
          <strong style="font-size:13px;">${report.title}</strong>
          <div style="font-size:11px;color:#475569;margin-top:2px;">${report.category.toUpperCase()} • ${report.severity.toUpperCase()}</div>
          <div style="font-size:11px;margin-top:4px;">${report.address}</div>
        </div>`,
      );
      marker.addTo(group);
    }

    if (origin) {
      boundsPoints.push([origin.lat, origin.lng]);
      L.marker([origin.lat, origin.lng], {
        icon: createPinIcon('#0f172a', 'A'),
      })
        .bindPopup('Origin')
        .addTo(group);
    }

    if (destination) {
      boundsPoints.push([destination.lat, destination.lng]);
      L.marker([destination.lat, destination.lng], {
        icon: createPinIcon('#2563eb', 'B'),
      })
        .bindPopup('Destination')
        .addTo(group);
    }

    if (userLocation) {
      boundsPoints.push([userLocation.lat, userLocation.lng]);
      const gpsIcon = L.divIcon({
        className: '',
        iconSize: [18, 18],
        iconAnchor: [9, 9],
        html: '<div class="gps-pulse-dot"></div>',
      });
      L.marker([userLocation.lat, userLocation.lng], { icon: gpsIcon })
        .bindPopup('Your Live Location')
        .addTo(group);
    }

    if (boundsPoints.length >= 2 && routes.length > 0) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [32, 32], maxZoom: 15 });
    } else {
      map.setView([center.lat, center.lng], 13);
    }
  }, [center, userLocation, origin, destination, routes, selectedRouteId, reports]);

  return (
    <div className="map-frame" style={height !== undefined ? { height } : undefined}>
      {topBadge && <div className="map-overlay-chip">{topBadge}</div>}
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
    </div>
  );
};
