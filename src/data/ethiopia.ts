/**
 * Ethiopia geography helpers used by the demo map and seed data.
 *
 * All coordinates are approximate and intended for visualisation only.
 * The outline is a deliberately simplified polygon, not a survey-grade border.
 */

export interface GeoPoint {
  lat: number;
  lng: number;
}

/** Map canvas used by RouteMapCanvas (SVG viewBox 0 0 1000 560). */
const MAP_SCALE = 44; // px per degree
const MAP_LNG0 = 32.6;
const MAP_LAT0 = 15.1;
const MAP_X0 = 165;
const MAP_Y0 = 15;

export function projectToMap(lat: number, lng: number): { x: number; y: number } {
  return {
    x: Math.round(MAP_X0 + (lng - MAP_LNG0) * MAP_SCALE),
    y: Math.round(MAP_Y0 + (MAP_LAT0 - lat) * MAP_SCALE),
  };
}

export function unprojectFromMap(x: number, y: number): { lat: number; lng: number } {
  return {
    lat: Number((MAP_LAT0 - (y - MAP_Y0) / MAP_SCALE).toFixed(4)),
    lng: Number((MAP_LNG0 + (x - MAP_X0) / MAP_SCALE).toFixed(4)),
  };
}

/** Pixels per kilometre on the demo map (approximate near the equator). */
export const MAP_PX_PER_KM = MAP_SCALE / 111;

/** Simplified national outline as [lng, lat] pairs, clockwise from the north-west. */
const OUTLINE_LNG_LAT: Array<[number, number]> = [
  [36.55, 14.26], [37.0, 14.4], [37.9, 14.88], [38.45, 14.42], [39.1, 14.6],
  [39.8, 14.5], [40.75, 14.12], [41.2, 13.78], [41.65, 13.35], [42.4, 12.47],
  [41.9, 11.78], [42.2, 11.05], [42.9, 10.99], [43.2, 10.2], [43.0, 9.5],
  [44.0, 9.0], [44.9, 8.0], [45.9, 7.95], [47.95, 8.0], [46.5, 6.3],
  [44.7, 5.0], [43.2, 4.8], [42.0, 4.2], [41.0, 3.97], [40.0, 3.5],
  [39.2, 3.5], [38.4, 3.6], [37.6, 3.6], [36.9, 4.4], [36.0, 4.45],
  [35.3, 5.2], [34.3, 6.0], [34.1, 7.0], [33.0, 7.9], [33.3, 8.4],
  [34.1, 9.5], [34.6, 10.8], [35.2, 11.6], [36.0, 12.6], [36.2, 13.6],
];

export function ethiopiaOutlinePath(): string {
  return (
    OUTLINE_LNG_LAT.map(([lng, lat], i) => {
      const { x, y } = projectToMap(lat, lng);
      return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
    }).join(' ') + ' Z'
  );
}

/** Approximate lake outlines (decorative). */
export function lakePath(points: Array<[number, number]>): string {
  return (
    points
      .map(([lng, lat], i) => {
        const { x, y } = projectToMap(lat, lng);
        return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
      })
      .join(' ') + ' Z'
  );
}

export const LAKE_TANA: Array<[number, number]> = [
  [37.05, 12.0], [37.4, 12.05], [37.5, 11.8], [37.3, 11.65], [37.05, 11.8],
];

export const CITY_COORDS: Record<string, GeoPoint> = {
  'Addis Ababa': { lat: 9.03, lng: 38.74 },
  Adama: { lat: 8.54, lng: 39.27 },
  Bishoftu: { lat: 8.75, lng: 38.98 },
  Modjo: { lat: 8.59, lng: 39.12 },
  Hawassa: { lat: 7.06, lng: 38.48 },
  Shashamane: { lat: 7.2, lng: 38.6 },
  'Dire Dawa': { lat: 9.6, lng: 41.86 },
  Jimma: { lat: 7.67, lng: 36.83 },
  'Bahir Dar': { lat: 11.59, lng: 37.39 },
  Mekelle: { lat: 13.5, lng: 39.47 },
  Gondar: { lat: 12.6, lng: 37.47 },
};

/** Approximate road links between hub ids with road distance in km. */
export const HUB_ROAD_EDGES: Array<[string, string, number]> = [
  ['hub-aaa', 'hub-aak', 25],
  ['hub-aaa', 'hub-bsh', 47],
  ['hub-bsh', 'hub-mdj', 26],
  ['hub-mdj', 'hub-adm', 26],
  ['hub-adm', 'hub-dir', 416],
  ['hub-adm', 'hub-haw', 176],
  ['hub-haw', 'hub-sha', 25],
  ['hub-aaa', 'hub-jim', 335],
  ['hub-aaa', 'hub-bhd', 510],
  ['hub-bhd', 'hub-gon', 180],
  ['hub-aaa', 'hub-mek', 780],
  ['hub-gon', 'hub-mek', 600],
];

/** Shortest road distance (km) between two hubs over the road graph. */
export function roadDistanceKm(fromHubId: string, toHubId: string): number {
  if (fromHubId === toHubId) return 0;
  const adj = new Map<string, Array<[string, number]>>();
  for (const [a, b, km] of HUB_ROAD_EDGES) {
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a)!.push([b, km]);
    adj.get(b)!.push([a, km]);
  }
  const dist = new Map<string, number>([[fromHubId, 0]]);
  const queue = new Set<string>([fromHubId]);
  while (queue.size) {
    let cur = '';
    let best = Infinity;
    for (const id of queue) {
      const d = dist.get(id) ?? Infinity;
      if (d < best) {
        best = d;
        cur = id;
      }
    }
    queue.delete(cur);
    if (cur === toHubId) return Math.round(best);
    for (const [next, km] of adj.get(cur) ?? []) {
      const nd = best + km;
      if (nd < (dist.get(next) ?? Infinity)) {
        dist.set(next, nd);
        queue.add(next);
      }
    }
  }
  return 0;
}

/** Hub ids on the shortest road path between two hubs (inclusive). */
export function roadPath(fromHubId: string, toHubId: string): string[] {
  if (fromHubId === toHubId) return [fromHubId];
  const adj = new Map<string, Array<[string, number]>>();
  for (const [a, b, km] of HUB_ROAD_EDGES) {
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a)!.push([b, km]);
    adj.get(b)!.push([a, km]);
  }
  const dist = new Map<string, number>([[fromHubId, 0]]);
  const prev = new Map<string, string>();
  const queue = new Set<string>([fromHubId]);
  while (queue.size) {
    let cur = '';
    let best = Infinity;
    for (const id of queue) {
      const d = dist.get(id) ?? Infinity;
      if (d < best) {
        best = d;
        cur = id;
      }
    }
    queue.delete(cur);
    if (cur === toHubId) break;
    for (const [next, km] of adj.get(cur) ?? []) {
      const nd = best + km;
      if (nd < (dist.get(next) ?? Infinity)) {
        dist.set(next, nd);
        prev.set(next, cur);
        queue.add(next);
      }
    }
  }
  const out: string[] = [];
  let at: string | undefined = toHubId;
  while (at) {
    out.unshift(at);
    at = prev.get(at);
  }
  return out[0] === fromHubId ? out : [fromHubId, toHubId];
}
