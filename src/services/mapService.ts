import type {
  GeocodedPlace,
  LatLng,
  RouteOption,
  SafetyReport,
} from '../types/saferoute';

const EARTH_RADIUS_M = 6371000;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineMeters(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

function pointToSegmentMeters(p: LatLng, a: LatLng, b: LatLng): number {
  const cosLat = Math.cos(toRad((a.lat + b.lat) / 2));
  const ax = a.lng * cosLat;
  const ay = a.lat;
  const bx = b.lng * cosLat;
  const by = b.lat;
  const px = p.lng * cosLat;
  const py = p.lat;

  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;

  if (lenSq === 0) {
    return haversineMeters(p, a);
  }

  let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));

  const closest: LatLng = {
    lat: a.lat + t * (b.lat - a.lat),
    lng: a.lng + t * (b.lng - a.lng),
  };
  return haversineMeters(p, closest);
}

export function minDistanceToRouteMeters(point: LatLng, path: LatLng[]): number {
  if (path.length === 0) return Infinity;
  if (path.length === 1) return haversineMeters(point, path[0]);

  let min = Infinity;
  for (let i = 0; i < path.length - 1; i++) {
    const d = pointToSegmentMeters(point, path[i], path[i + 1]);
    if (d < min) min = d;
  }
  return min;
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDuration(seconds: number): string {
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

export interface TravelTimeBreakdown {
  driveLabel: string;
  twoWheelerLabel: string;
  walkLabel: string;
  etaClock: string;
}

export function estimateTravelModes(
  distanceMeters: number,
  driveDurationSeconds: number,
): TravelTimeBreakdown {
  const driveSecs = Math.max(60, driveDurationSeconds);
  const twoWheelerSecs = Math.max(60, Math.round(driveSecs * 1.12));
  const walkSecs = Math.max(60, Math.round(distanceMeters / 1.35));
  const etaClock = new Date(Date.now() + driveSecs * 1000).toLocaleTimeString(
    [],
    { hour: '2-digit', minute: '2-digit' },
  );

  return {
    driveLabel: formatDuration(driveSecs),
    twoWheelerLabel: formatDuration(twoWheelerSecs),
    walkLabel: formatDuration(walkSecs),
    etaClock,
  };
}

async function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 4000): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
}

export async function searchPlaces(query: string): Promise<GeocodedPlace[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
    trimmed,
  )}&limit=5&addressdetails=1`;

  try {
    const res = await fetchWithTimeout(url, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as Array<{
      display_name: string;
      lat: string;
      lon: string;
      name?: string;
    }>;
    return data.map((item) => ({
      displayName: item.display_name,
      shortName: item.name || item.display_name.split(',')[0].trim(),
      lat: Number(item.lat),
      lng: Number(item.lon),
    }));
  } catch {
    return [];
  }
}

export async function reverseGeocode(coords: LatLng): Promise<string> {
  const fallback = `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`;
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${coords.lat}&lon=${coords.lng}`;
    const res = await fetchWithTimeout(url, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return fallback;
    const data = (await res.json()) as { display_name?: string };
    if (!data.display_name) return fallback;
    return data.display_name.split(',').slice(0, 3).join(',').trim();
  } catch {
    return fallback;
  }
}

interface RawRoute {
  coordinates: LatLng[];
  distanceMeters: number;
  durationSeconds: number;
}

function buildOffsetAlternate(base: RawRoute, offsetDirection: 1 | -1): RawRoute {
  const coords = base.coordinates;
  if (coords.length < 2) return base;

  const start = coords[0];
  const end = coords[coords.length - 1];
  const dLat = end.lat - start.lat;
  const dLng = end.lng - start.lng;
  const span = Math.sqrt(dLat * dLat + dLng * dLng) || 0.01;
  // Perpendicular vector scaled by ~14% of total span
  const perpLat = (-dLng / span) * span * 0.14 * offsetDirection;
  const perpLng = (dLat / span) * span * 0.14 * offsetDirection;

  const shifted = coords.map((pt, idx) => {
    const progress = idx / (coords.length - 1);
    const bell = Math.sin(progress * Math.PI);
    return {
      lat: pt.lat + perpLat * bell,
      lng: pt.lng + perpLng * bell,
    };
  });

  return {
    coordinates: shifted,
    distanceMeters: Math.round(base.distanceMeters * 1.12),
    durationSeconds: Math.round(base.durationSeconds * 1.14),
  };
}

function buildSyntheticRoutes(origin: LatLng, destination: LatLng): RawRoute[] {
  const straightMeters = Math.max(500, haversineMeters(origin, destination));
  const steps = 16;
  const baseCoords: LatLng[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    baseCoords.push({
      lat: origin.lat + (destination.lat - origin.lat) * t,
      lng: origin.lng + (destination.lng - origin.lng) * t,
    });
  }
  const direct: RawRoute = {
    coordinates: baseCoords,
    distanceMeters: Math.round(straightMeters * 1.22),
    durationSeconds: Math.round((straightMeters * 1.22) / 8.5),
  };
  return [
    buildOffsetAlternate(direct, 1),
    direct,
    buildOffsetAlternate(direct, -1),
  ];
}

export function findNearestSafeHaven(
  origin: LatLng,
  reports: SafetyReport[],
): { report: SafetyReport; distanceMeters: number } | null {
  const havens = reports.filter(
    (r) => r.status === 'active' && r.category === 'safe_haven',
  );
  if (havens.length === 0) return null;

  let best: { report: SafetyReport; distanceMeters: number } | null = null;
  for (const haven of havens) {
    const d = haversineMeters(origin, {
      lat: haven.latitude,
      lng: haven.longitude,
    });
    if (!best || d < best.distanceMeters) {
      best = { report: haven, distanceMeters: d };
    }
  }
  return best;
}

export function evaluateRoutesSafety(
  rawRoutes: RawRoute[],
  reports: SafetyReport[],
  nightMode = false,
): RouteOption[] {
  const activeReports = reports.filter((r) => r.status === 'active');

  const scored = rawRoutes.map((route, idx) => {
    let score = 96;
    const nearbyIncidents: SafetyReport[] = [];
    let safeHavensCount = 0;

    for (const report of activeReports) {
      const dist = minDistanceToRouteMeters(
        { lat: report.latitude, lng: report.longitude },
        route.coordinates,
      );

      if (report.category === 'safe_haven') {
        if (dist <= 550) {
          safeHavensCount += 1;
          score += 3;
        }
        continue;
      }

      if (dist <= 450) {
        nearbyIncidents.push(report);
        const severityPenalty =
          report.severity === 'high' ? 18 : report.severity === 'medium' ? 11 : 6;
        const categoryPenalty =
          report.category === 'crime' ||
          report.category === 'harassment' ||
          report.category === 'accident'
            ? 4
            : 0;
        const nightMultiplier =
          nightMode &&
          (report.category === 'lighting' ||
            report.category === 'crime' ||
            report.category === 'harassment')
            ? 1.35
            : 1;
        const proximityFactor = dist <= 180 ? 1.15 : 0.9;
        score -= Math.round(
          (severityPenalty + categoryPenalty) * proximityFactor * nightMultiplier,
        );
      }
    }

    const clampedScore = Math.max(18, Math.min(98, score));
    const riskTier: RouteOption['riskTier'] =
      clampedScore >= 80 ? 'safe' : clampedScore >= 55 ? 'moderate' : 'high_risk';

    return {
      id: `route-${idx}`,
      label: `Route ${idx + 1}`,
      coordinates: route.coordinates,
      distanceMeters: route.distanceMeters,
      durationSeconds: route.durationSeconds,
      safetyScore: clampedScore,
      riskTier,
      nearbyIncidents,
      safeHavensCount,
      recommended: false,
    };
  });

  scored.sort((a, b) => {
    if (b.safetyScore !== a.safetyScore) return b.safetyScore - a.safetyScore;
    return a.durationSeconds - b.durationSeconds;
  });

  return scored.map((route, index) => ({
    ...route,
    recommended: index === 0,
    label:
      index === 0
        ? 'Safest Recommended Route'
        : route.riskTier === 'high_risk'
          ? 'High-Risk Shortcut'
          : 'Alternate Route',
  }));
}

export async function fetchCandidateRoutes(
  origin: LatLng,
  destination: LatLng,
  reports: SafetyReport[],
  nightMode = false,
): Promise<RouteOption[]> {
  let rawRoutes: RawRoute[] = [];

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson&alternatives=true&steps=false`;
    const res = await fetchWithTimeout(url);
    if (res.ok) {
      const json = (await res.json()) as {
        routes?: Array<{
          distance: number;
          duration: number;
          geometry: { coordinates: Array<[number, number]> };
        }>;
      };
      if (json.routes && json.routes.length > 0) {
        rawRoutes = json.routes.slice(0, 3).map((r) => ({
          distanceMeters: Math.round(r.distance),
          durationSeconds: Math.round(r.duration),
          coordinates: r.geometry.coordinates.map(([lng, lat]) => ({ lat, lng })),
        }));
      }
    }
  } catch {
    // Offline or network error falls through to synthetic route generator
  }

  if (rawRoutes.length === 0) {
    rawRoutes = buildSyntheticRoutes(origin, destination);
  } else if (rawRoutes.length === 1) {
    rawRoutes = [rawRoutes[0], buildOffsetAlternate(rawRoutes[0], 1)];
  }

  return evaluateRoutesSafety(rawRoutes, reports, nightMode);
}
