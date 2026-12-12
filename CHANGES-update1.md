# RouteIQ — Update 1

**Scope:** shared-state foundation + Ethiopian seed data + Module 1 (Command Overview).

## How to apply
1. Unzip over your project root (same relative paths; only changed/new files are included).
2. `npm install --legacy-peer-deps` (your existing esbuild/vite peer conflict; no new dependencies were added).
3. `npm run dev`. If you ran the app before, the old `routeiq_routes_v2` key is removed automatically; new state lives under `routeiq_state_v3` (use "Reset demo data" in Command Overview to restore the seed).

## What changed
**Shared store (new):** `src/store/` — `fleetStore.tsx` (provider, validated action creators), `fleetReducer.ts` (cross-module effects + notifications/activity log), `rules.ts` (dispatch validation), `builders.ts`, `selectors.ts` (KPIs, health, alerts, schedule). `App.tsx` now runs entirely on it; existing modules keep their props and are fed from the store.
**Seed data (new):** `src/data/seed/*`, `src/data/ethiopia.ts` — 12 hubs, 52 vehicles, 36 drivers, 139 deliveries, 56 dispatches/routes, 57 work orders, 126 fuel/charging transactions, 61 daily snapshots; Ethiopian cities, plates, road graph. `mockLogisticsData.ts` re-exports it.
**Command Overview:** 14 KPI cards with previous-period delta, sparkline and module links; fleet-health donut (5 tiers); live-operations strip; Ethiopia map + route inspector; financial snapshot with cost trend and cost per distance; tabbed alerts (critical, maintenance, documents, deviations, fuel/battery) + activity feed; today's schedule with Approve / Start / +15% / Pause / Resume / Delay / Complete / Cancel; seven working quick-action forms (register vehicle, add driver, create delivery, create dispatch with live validation, plan route, record fuel/charging, maintenance request); reset demo data.
**Shell:** Ethiopian regions, global search across vehicles, drivers, deliveries, dispatches, routes, maintenance, fuel/charging and hubs, updated module subtitles. Still no sidebar.
**Shared UI (new):** `components/ui/` (Modal, Field/validation, Toast, ModuleHeader), `components/charts/charts.tsx` (sparkline, donut, stacked bars, bars). Reused by later updates.
**Also:** Ethiopia map outline in `RouteMapCanvas`, new hub categories in `HubsDirectoryView`, ETB option in General Settings, Ethiopian hub codes in Vehicle registration.

## Workflows live after this update
A (register vehicle + driver assignment), B (delivery → dispatch → start → Live Tracking), C (complete trip: deliveries, mileage, KPIs), D (critical maintenance blocks dispatch), E (fuel record → costs/KPIs), F (plan route → appears in routes), H (notifications/alerts). G (hub arrival/departure) is in the store; its UI arrives with the Hubs update.

## Decisions to know
- Default display stays **USD / miles** so modules not yet upgraded look consistent. Switch to ETB / km in General Settings (ETB uses a fixed demo rate of 140 per USD). We'll flip the default once all modules are upgraded.
- Everything shown as GPS, telemetry, deviations, delays and conditions is simulated demo data and labelled so.
- The Gemini endpoint in `server.ts` is untouched.

## Not yet upgraded (coming in later updates)
Update 2: Live Tracking · 3: Vehicles · 4: Drivers · 5: Deliveries (8-step wizard, POD) · 6: Dispatch · 7: Route Planning · 8: Maintenance · 9: Fuel & Energy (still uses its own local EV state) · 10: Analytics · 11: AI Intelligence · 12: Hubs. These still show some US wording / $ and miles until their turn.

## Verified
`tsc --noEmit` clean · `vite build` succeeds (chunk-size warning only) · browser run: all 12 sections load, no sidebar, no console errors (only the sandbox blocking Google Fonts), dark and light themes, workflows A–E tested end to end.
