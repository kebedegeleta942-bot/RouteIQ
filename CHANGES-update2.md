# RouteIQ — Update 2: Live Tracking

Apply on top of Update 1: unzip over the project root, then `npm install --legacy-peer-deps` (no new dependencies).

## What's new
Live Tracking is now a workspace with a contextual tab bar (same pattern as Fuel & Energy):
- **Fleet Map** — zoom/pan map of Ethiopia with every vehicle, status colours, heading arrows, geofence layer, planned route of the selected vehicle. Side panel with search, status filter, sorting (status, speed, lowest fuel/battery, ETA) and a vehicle card: photo, plate, model, driver, speed, fuel or battery, location, destination, ETA, trip progress, last GPS update, links to Vehicles/Drivers, demo SOS.
- **Trip History & Replay** — every started or completed dispatch as a trip: start/end, distance, duration, moving time, average/max speed, stops and idle periods; replay with play/pause, 1×/3×/8×, scrub bar and jump-to-event.
- **Geofencing** — circular zones (Depot, Customer area, Service zone, Restricted zone, High-risk area). Create by clicking the map, activate/deactivate, delete with confirmation, see vehicles currently inside, and a feed of simulated entry/exit events and alerts. Depot zones follow registered hubs.
- **Route Deviations** — planned (dashed) versus actual simulated path, deviation distance, detection time, vehicle and driver, acknowledge action.
- **Safety Monitoring** — simulated overspeeding, harsh braking, excessive idling and unusual-movement events, per-driver counts, acknowledge, and an SOS demonstration (raise/resolve).

## Integration
- Shared store gained `geofences`, `sosDemos`, `ackedAlerts` (persisted; older saved state is merged with defaults, so nothing resets).
- An active SOS demo shows as a critical alert in Command Overview and raises a notification; acknowledging a deviation removes it from Command Overview alerts.
- Selecting a route elsewhere (e.g. Command Overview) selects its vehicle when opening Live Tracking.
- New `src/lib/telemetry.ts` produces all simulated telemetry deterministically from routes, dispatches and vehicles; every screen labels it as simulated.

## Honest limits
No real GPS, traffic or emergency integration. Geofences are circles only. Incident reporting from Live Tracking arrives with the Safety & Incidents tab in Update 4.

## Verified
`tsc` clean, `vite build` OK, browser run: all five tabs, replay, geofence create/duplicate-name validation/delete, deviation acknowledge, SOS → Command Overview alert, no console errors.
