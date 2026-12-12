import type { Geofence, HubNode } from '../../types/routeiq';

/** Depot geofences follow the seeded hubs; a few operational zones are added for realism (illustrative). */
export function buildGeofences(hubs: HubNode[], now: Date): Geofence[] {
  const created = new Date(now.getTime() - 40 * 86_400_000).toISOString();
  const depots: Geofence[] = hubs
    .filter((h) => h.lat !== undefined && h.lng !== undefined)
    .map((h) => ({
      id: `GF-${h.code}`,
      name: `${h.name} perimeter`,
      category: (h.category === 'Service & Maintenance Center' ? 'Service zone' : 'Depot') as Geofence['category'],
      lat: h.lat!,
      lng: h.lng!,
      radiusKm: h.category === 'Main Depot' ? 4 : 2.5,
      active: true,
      alertOnEntry: true,
      alertOnExit: true,
      hubId: h.id,
      createdAt: created,
    }));
  const zones: Geofence[] = [
    { id: 'GF-ZN-01', name: 'Addis Ababa core — restricted heavy-truck hours', category: 'Restricted zone', lat: 9.03, lng: 38.74, radiusKm: 6, active: true, alertOnEntry: true, alertOnExit: false, notes: 'Illustrative restriction: heavy trucks avoid the city core in daytime.', createdAt: created },
    { id: 'GF-ZN-02', name: 'Awash corridor — high-risk stretch', category: 'High-risk area', lat: 8.99, lng: 40.17, radiusKm: 18, active: true, alertOnEntry: true, alertOnExit: true, notes: 'Illustrative: frequent road works and livestock crossings.', createdAt: created },
    { id: 'GF-ZN-03', name: 'Adama industrial park customers', category: 'Customer area', lat: 8.52, lng: 39.2, radiusKm: 5, active: true, alertOnEntry: true, alertOnExit: true, createdAt: created },
  ];
  return [...depots, ...zones];
}
