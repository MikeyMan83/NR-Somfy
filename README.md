# NR-Somfy

Zonneschermen (Somfy Tahoma) Node-RED flow tab, extracted from a HeishaMoNR-based Node-RED instance (NR 5.0.1, dashboard DB1).

- `zonneschermen-tab.json` - complete flow tab `Somfy Tahoma APIs`: 161 nodes = 155 flow nodes + tab node + dashboard ui_tab `Zonneschermen` + 4 ui_groups (Input, Current State, Chart, Control). Baseline v0.1.0, extracted from the flows export of 2026-12-02 and byte-verified against the source instance.
- `version.json` - tab version; bump on every change (same protocol as HeishamonNR-update-tab).

## Contents (what the tab does)
- Per-screen dashboard controls: switches, Wind Woonkamer/Zipscreens setpoints, Lux Up/Down, Switchtemp x4 rooms, Humidity Delta.
- Tahoma local API (`${TAHOMA_HOST}`:8443): polling cover states and luminance.
- Sun in/out logic: 6x per-room `Functie <room>` nodes decide up/down from indoor room temperature (globals `Climate.<Room>.Temperature`), light sensor and per-room setpoints.
- Home Assistant integration: cover commands via `api-call-service`, plus `Process HA Blinds Command` for HA-driven control and state sync back to the dashboard.
- Manual override via wall buttons (`function knopbediening`, `Sunscreen.ManualOverride`).
- Self-update from GitHub via the dashboard `Update` group ([Check for updates] / [Update from GitHub]), HeishamonNR-ha-bridge pattern — see "Self-update from GitHub" below.
- Wind alarm via link in `Wind`, fed by the Climate tab's link out `Wind` (ClimateNR).

## External dependencies (must exist on the target instance; local configs always win)
- MQTT broker config id `92e5b2c.00a8b5`.
- Home Assistant websocket server config id `221b27c7aa8b6e72`.
- Link in `Wind` (`c23caaad5005c3ce`), fed by ClimateNR link out `f0556cd2fb75c2e1`.
- Global context reads: `Climate.<Room>.Temperature`, `Climate.Humidity.Delta` (written by ClimateNR sensors; the Delta input widget itself currently lives here, see backlog).
- Tahoma local API reachable at `${TAHOMA_HOST}:8443` (deploy-time value, see "Deploy-time configuration").

## Global context written
`Sunscreen.*`, `Tahoma.*` (Light_Up/Light_Down), `Climate.Humidity.Delta` (via the Humidity Delta trio, see backlog).

## Deploy-time configuration

Since v0.2.0 the tab is genericized: house-specific values are placeholders, not literals. All node ids, wires and link contracts are unchanged (id-stable), so merging into the running flow by node id keeps every contract intact — but the placeholder values must be filled in at deploy time:

- `${TAHOMA_HOST}` — Tahoma local API host (the `:8443` port is kept literal in the request URLs).
- `${TAHOMA_DEVICE_LUX_OID}` — URL-encoded OID path segment of the Tahoma lux/light sensor device (`io%3A%2F%2F…`), used in `Get Lichtsensor State` / `Get Devices`.
- `${TAHOMA_DEVICE_COVER_OID}` — URL-encoded OID path segment of the Tahoma cover device (`io%3A%2F%2F…`), used in both `Get Zonnescherm State` requests.
- `${HA_COVER_SUNEA}` / `${HA_COVER_SUNEA_2}` — HA cover entities for the two Sunea screens.
- `${HA_COVER_SUNILUS}` / `${HA_COVER_SUNILUS_2}` — HA cover entities for the two Sunilus screens.
- `${HA_COVER_BALCONY_DOOR}` / `${HA_COVER_BALCONY_WINDOW}` — HA cover entities for the balcony door/window zonwering.
- `${HA_SENSOR_LUX}` — HA luminance sensor entity (rear light sensor).
- `${ZW_NODE_LIVINGROOM}` / `${ZW_DEVICE_LIVINGROOM_BUTTONS}` — Z-Wave living-room 4-button wall switch (node/device segments of the scene topics).
- `${MQTT_BLINDS_COMMAND_TOPIC}` / `${MQTT_BLINDS_STATE_TOPIC}` — MQTT topics for HA blinds automatic-control command/state.

Never commit real values back into this repo; keep them in the instance (environment variables, credentials, or a non-committed config file).

## Install on a new instance (P2)

1. Prerequisites on the target Node-RED instance: an MQTT broker config, a Home Assistant websocket server config, the Tahoma local API reachable (`${TAHOMA_HOST}:8443`, login via the Tahoma app flow), and — for the automatic sun/wind logic — NR-Climate installed (its link out `f0556cd2fb75c2e1` feeds this tab's link in `Wind`, and it writes the `Climate.<Room>.Temperature` globals the `Functie <room>` nodes read).
2. Import `zonneschermen-tab.json` (menu → Import). The merge is by node id; on a fresh instance the pinned config ids `92e5b2c.00a8b5` (MQTT broker) and `221b27c7aa8b6e72` (HA server) will not exist — re-point those two references to your local config nodes (or let the self-updater's rescue do it on first update).
3. Fill in every `${PLACEHOLDER}` from "Deploy-time configuration" (Tahoma host + device OIDs, HA cover/sensor entities, Z-Wave button topics, MQTT blinds topics). Keep real values out of this repo.
4. Deploy. The tab now shows the `Update` group — from here on, [Check for updates] / [Update from GitHub] keep the tab current from this repo.
5. Verify structure any time with `node test/harness.js` from this repo.

## Self-update from GitHub (since v0.3.0)

The tab can update itself from this repo, HeishamonNR-ha-bridge pattern: the `Update` dashboard group has [Check for updates] (fetches the pinned `version.json`, no changes) and [Update from GitHub] (downloads the pinned `zonneschermen-tab.json` and deploys it through the local Node-RED Admin API). The deploy merges by node id and replaces only this tab's nodes — link and config contracts with NR-Climate / HeishaMoNR stay intact. The downloaded file must carry the tab version in the tab node `info` and match `version.json`; a dashboard-framework switch is refused.

Optional Admin API settings (env vars, never committed): `SOMFY_ADMIN_BASE` (default `http://127.0.0.1:1880`), `SOMFY_ADMIN_USER` / `SOMFY_ADMIN_PASS` (only if the Admin API requires login). `WPU_ADMIN_*` are honored as fallback.

## Backlog (prioritized; one id-stable release per item)

### P0 — Drop-in replacement that preserves instance values (generalize the self-update)
Today a GitHub self-update replaces the tab wholesale, so `${PLACEHOLDER}` fields reset on every update. Make updates true drop-in replacements for any installer:
- preferred: resolve placeholders at runtime from env (e.g. a tiny helper before the Tahoma http nodes doing `env.get('TAHOMA_HOST')`), so the repo file always ships placeholders and updates never clobber live values;
- alternative: in `somfyupd.brain`'s merge, for each downloaded node whose id exists locally, carry over locally-filled values for placeholder fields.
- Verify: update from v0.4.0 keeps filled values; harness green.

### P1 — Generalize remaining house-specific values
- Done in v0.5.0: Tahoma device OIDs → `${TAHOMA_DEVICE_LUX_OID}` / `${TAHOMA_DEVICE_COVER_OID}` (see CHANGELOG).

### P2 — Install-on-a-new-instance guide
- Done: README "Install on a new instance" section (prerequisites, config-id repointing, placeholder checklist, bootstrap import, then self-update).

### P3 — Flow refactors (from the 2026-12-02 cross-tab audit)
1. Move the Humidity Delta trio (ui_numeric `Humidity Delta` `49c3b978953fb95a`, function `Humidity delta setpoint` `8449feef0457e754`, `Load on boot` `7959359c92833e92`) to NR-Climate: it stores `Climate.Humidity.Delta`, consumed by the Climate tab's WTW ventilation control (coordinate with the NR-Climate chat; NR-Climate lists this as its backlog item 4).
2. Consolidate 10x `Load on boot` into a single boot inject loop.
3. Template-ize the 4x `Switchtemp <room>` numerics + per-room `Functie <room>` nodes (also shrinks the hardcoded `ROOMS` map in the up/down router).
4. Split the shared `Zonneschermen` dashboard page (owned here) once NR-Climate gets its own page.
5. Subflow `Zonnescherm service` (`090dd6fdbc576709`) is dangling on the source instance (zero instances since the SubFlow Tahoma tab was removed); keep it excluded here. Delete or restore it on the instance.

### Done
- v0.2.0: genericization sweep (house-specific values → `${PLACEHOLDER}`, id-stable; see CHANGELOG).
- v0.3.0: bridge-style self-update section ([Check for updates] / [Update from GitHub]); see CHANGELOG.
- v0.4.0: 6x identical `Function up/down` consolidated into one topic-routed `Function up/down (all rooms)` (id `84a7abdf50f0331c` kept); see CHANGELOG.
- v0.5.0: Tahoma device OIDs → placeholders (P1); see CHANGELOG.
- Docs: install-on-a-new-instance guide (P2).

## Import / merge model
This repo is the versioned source of the tab; merge into the running flow by node id. Node ids are unchanged from the source instance, so shared config nodes (MQTT broker, HA server) and link in/out contracts keep working. Since v0.2.0 house-specific values (Tahoma host, HA entity names, Z-Wave/MQTT topics) are `${PLACEHOLDER}`s — fill them in at deploy time, see "Deploy-time configuration".

## Test
`node test/harness.js` - structural assertions: tab node id/label, unique ids, wires stay in-tab, link contracts, config-id allowlists, owned ui_groups, no subflow instances, version.json semver.
