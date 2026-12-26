# NR-Somfy

Zonwering & Klimaat (Somfy Tahoma) Node-RED flow tab, extracted from a HeishaMoNR-based Node-RED instance (NR 5.0.1, dashboard DB1).

- `zonneschermen-tab.json` - complete flow tab `Somfy Tahoma APIs`: 150 nodes = 140 flow nodes + 2 canvas groups + tab node + dashboard ui_tab `Zonwering & Klimaat` (renamed from `Zonneschermen` in v0.7.14) + 6 ui_groups (Zon, Wind & Ventilatie, Current State, Chart, Control, Somfy status). Baseline v0.1.0 (168 nodes at the 2026-12-02 extraction, byte-verified against the source instance); the structure has evolved id-stably since (see CHANGELOG).
- `version.json` - tab version; bump on every change (same protocol as HeishamonNR-update-tab).

## Contents (what the tab does)
- Per-screen dashboard controls: switches, Wind Woonkamer/Zipscreens setpoints, Lux Up/Down, Switchtemp x4 rooms, Humidity Delta (the Min. daling / `Climate.Ventilation.MIN_DAAL` widget was retired in v0.7.26: dead since NR-Climate v0.6.28).
- Tahoma local API (`${TAHOMA_HOST}`:8443): polling cover states and luminance.
- Sun in/out logic: 5x per-room `Functie <room>` nodes decide up/down from indoor room temperature (globals `Climate.<Room>.Temperature`), light sensor and per-room setpoints. Since v0.7.26 the FIRST branch inside the OnOff guard retracts the room's covers at/above the wind setpoint (legacy Tahoma behaviour restored - the extraction had kept only the hold branch): per-family polarity (awnings close_cover, zipscreens open_cover), and the wind branch is the only branch that physically commands non-kitchen covers.
- Home Assistant integration: cover commands via `api-call-service`, plus `Process HA Blinds Command` for HA-driven control and state sync back to the dashboard.
- Manual override via wall buttons (`function knopbediening`, `Sunscreen.ManualOverride`).
- Self-update from this repo, driven by the Flow manager's Somfy [Update] row button (the dashboard `Somfy update` group became the `Somfy status` group in v0.7.25: buttons retired, Version text kept), HeishamonNR-ha-bridge pattern — see "Self-update from GitHub" below.
- Wind alarm via link in `Wind`, fed by the Climate tab's link out `Wind` (ClimateNR).

## External dependencies (must exist on the target instance; local configs always win)
- MQTT broker config id `92e5b2c.00a8b5`.
- Home Assistant websocket server config id `221b27c7aa8b6e72`.
- Link in `Wind` (`c23caaad5005c3ce`), fed by ClimateNR link out `f0556cd2fb75c2e1`.
- Global context reads: `Climate.<Room>.Temperature`, `Climate.Humidity.Delta` (written by ClimateNR sensors; the Delta input widget itself currently lives here, see backlog), and since v0.7.17 the real setpoint globals `Sunscreen.Light_Down`/`Sunscreen.Light_Up` (Sunscreen Light) and `Sunscreen.Wind_Setpoint.Awning`/`.Zipscreens` (Wind Test) - the never-written `Wind.*`/`Tahoma.Light_*` reads are fixed.
- Tahoma local API reachable at `${TAHOMA_HOST}:8443` (deploy-time value, see "Deploy-time configuration").

## Global context written
`Sunscreen.*`, `Tahoma.*` (informational `Wind_*` state writes from the Wind Test debug chain; no reader) and `Climate.Humidity.Delta` (the Humidity Delta input, consumed by NR-Climate's WTW logic; the `Climate.Ventilation.MIN_DAAL` duo was retired in v0.7.26 together with NR-Climate v0.6.28's regime change).

## Deploy-time configuration

Since v0.2.0 the tab is genericized: house-specific values are placeholders, not literals. All node ids, wires and link contracts are unchanged (id-stable), so merging into the running flow by node id keeps every contract intact — but the placeholder values must be filled in at deploy time:

- `${TAHOMA_HOST}` — Tahoma local API host (the `:8443` port is kept literal in the request URLs).
- `${TAHOMA_DEVICE_LUX_OID}` — URL-encoded OID path segment of the Tahoma lux/light sensor device (`io%3A%2F%2F…`), used in `Get Lichtsensor State` / `Get Devices`.
- `${TAHOMA_DEVICE_COVER_OID}` — URL-encoded OID path segment of the Tahoma cover device (`io%3A%2F%2F…`), used in both `Get Zonnescherm State` requests.
- `${HA_COVER_SUNEA}` / `${HA_COVER_SUNEA_2}` — HA cover entities for the two Sunea screens.
- `${HA_COVER_SUNILUS}` / `${HA_COVER_SUNILUS_2}` — HA cover entities for the two Sunilus screens.
- `${HA_COVER_BALCONY_DOOR}` / `${HA_COVER_BALCONY_WINDOW}` — HA cover entities for the balcony door/window zonwering.
  - The six `${HA_COVER_*}` names also appear inside the `Sync cover state to dashboard toggles` function's entity-id comparisons; since v0.6.1 the updater fills them from the same carried field values.
- `${HA_SENSOR_LUX}` — HA luminance sensor entity (rear light sensor).
- `${ZW_NODE_LIVINGROOM}` / `${ZW_DEVICE_LIVINGROOM_BUTTONS}` — Z-Wave living-room 4-button wall switch (node/device segments of the scene topics).
- `${MQTT_BLINDS_COMMAND_TOPIC}` / `${MQTT_BLINDS_STATE_TOPIC}` — MQTT topics for HA blinds automatic-control command/state.

Never commit real values back into this repo; keep them in the instance (environment variables, credentials, or a non-committed config file).

## Install on a new instance (P2)

1. Prerequisites on the target Node-RED instance: an MQTT broker config, a Home Assistant websocket server config, the Tahoma local API reachable (`${TAHOMA_HOST}:8443`, login via the Tahoma app flow), and — for the automatic sun/wind logic — NR-Climate installed (its link out `f0556cd2fb75c2e1` feeds this tab's link in `Wind`, and it writes the `Climate.<Room>.Temperature` globals the `Functie <room>` nodes read).
2. Import `zonneschermen-tab.json` (menu → Import). The merge is by node id; on a fresh instance the pinned config ids `92e5b2c.00a8b5` (MQTT broker) and `221b27c7aa8b6e72` (HA server) will not exist — re-point those two references to your local config nodes (or let the self-updater's rescue do it on first update).
3. Fill in every `${PLACEHOLDER}` from "Deploy-time configuration" (Tahoma host + device OIDs, HA cover/sensor entities, Z-Wave button topics, MQTT blinds topics). Keep real values out of this repo.
4. Deploy. The tab now shows the `Somfy status` group (Version text only, v0.7.25) — from here on, the Flow manager's Somfy [Update] row button keeps the tab current from this repo.
5. Verify structure any time with `node test/harness.js` from this repo.

## Bootstrap the self-updater on a live old-flow instance (one-time migration)

For an instance still running the old (pre-repo) flow, the migration is **additive — do NOT delete the old tab first**. The repo tab ships `${...}` placeholders, not values; the values that fill them live in the old tab's nodes, and the updater's carry-over merge reads them from there. Removing the old tab before updating would destroy exactly the values the merge needs and leave 24 field values + 8 code values to refill by hand.

1. Download `somfyupd-bootstrap.json` (9 nodes since v0.7.25: the Somfy status dashboard group, updater brain, http/catch/toast/debug, version/boot). It contains zero house values; its wires are all internal; its `z`/group/tab references point at the ids the old flow already has.
2. Node-RED menu → Import → select the file → Import. The nodes land on the existing `Somfy Tahoma APIs` tab and the `Somfy status` group appears on the existing `Zonwering & Klimaat` dashboard page. Nothing existing is modified or removed.
3. Deploy. The Version text lands in the `Somfy status` group; the machine itself has no dashboard controls anymore (v0.7.25).
4. Press the Flow manager Somfy **[Update]** row button. The brain downloads the pinned tab, validates the version marker, carries your 24 local field values over, fills the 8 code placeholders in the Sync node from those same values, checks the palette, and deploys the merged flow atomically. Expected toast: "24 local value(s) kept. 8 value(s) filled into code."
5. Verify: Tahoma polling (Current State widgets update), a screen command, the dashboard toggles following HA state. Anything off → the rollback chain still exists as dead code and can be triggered manually from the editor if ever needed (v0.7.25; the pre-update snapshot is still taken on every ride).
6. The merge replaces the whole tab's nodes, so nodes deleted from the repo (the five old duplicate `Function up/down` ids) disappear from the flow and are listed in the dropped report. The dangling `Zonnescherm service` subflow (if present on the instance) is swept out of the deploy automatically since v0.7.18 (`deadSweep` strips the dead definition, its internals and any instances; the toast lists what was removed).

`node test/migration-sim.js` from this repo simulates this exact path (old filled flow + imported bootstrap → update → rollback) against the real brain code.

## Self-update from GitHub (since v0.3.0)

The tab can update itself from this repo, HeishamonNR-ha-bridge pattern. Until v0.7.24 the `Somfy update` dashboard group carried [Update from GitHub] and [Rollback last update]; v0.7.25 retires both plus the [Update status] line bridge-style (NR-Climate v0.6.19 and HeishamonNR-ha-bridge v1.5.4 did the same): the group keeps only the Version text, and NR-FlowManager's Somfy [Update] row button (`fm.tpl.upd.somfy` sends `{payload:'update', topic:'somfyupd'}` to `somfyupd.brain`) drives the machine. The brain's check dispatch is dead code since v0.7.19's shared button retirement; the rollback dispatch is protected dead code since v0.7.25 (outputs kept, snapshots still taken on every ride). The deploy merges by node id and replaces only this tab's nodes — link and config contracts with NR-Climate / HeishaMoNR stay intact. Since v0.7.18 the merge also sweeps the dead `Zonnescherm service` subflow (`090dd6fdbc576709`) out of the deploy set: while present it blocked every full-flow deploy pre-flight (e.g. the HA bridge updater). The downloaded file must carry the tab version in the tab node `info` and match `version.json`; a dashboard-framework switch is refused.

Since v0.7.3 the update outcome is persistent: every phase writes the outcome record and the result (success, failure or rollback) is stored in file context and restored on boot, so a deploy whose response dies in the flow restart still shows its result. Since v0.7.10 `version.json` and the tab file are fetched through the GitHub API contents endpoint (base64 envelope, ~60 s cache) instead of raw.githubusercontent, whose per-edge caches can serve stale files right after a push; the `flowUrl` pin check accepts both the raw and the GitHub API prefixes of this repo. Since v0.7.20 the markers and the outcome live in FLOW context (file store): Node-RED node context is private PER NODE, so the boot verfn could never read the brain's node-context writes before v0.7.20 - the self-heal verdict never fired (NR-Climate's live-proven flow.get/set pattern). Since v0.7.25 the retired Update status widget no longer displays the record (toasts report live), but the v0.7.24 cleanup-outcome record and the boot self-heal still work unchanged.

Since v0.7.23 the boot inject also feeds the updater brain: on every flow start it runs a dead-node check (GET /flows through the Admin API) and, only when `deadSweep` finds something, deploys the swept set right away (full v2 deploy with a fresh rev). A clean instance is a silent no-op - one loopback GET, no deploy, no toast, no status noise; after a cleanup deploy the restart re-runs the check, finds nothing, and stops. This closes the sweep catch-22 for good: the press that installs new sweep code always runs the OLD brain, so a sweep that only fires inside the update machine needs a second, equal-version press to ever run - at boot the running brain carries its own rules and the cleanup lands with the very update that ships it. The outcome is turned into a verdict at the next boot ("Boot cleanup: removed N dead node(s) automatically") via the `bsPending` marker, written before the POST like the v0.7.15 deploy markers (since v0.7.25 the verdict's status-line output is unwired, but the persistent outcome record and the Node-RED log lines remain the audit trail). Failures are silent (409 or a dropped POST: the next boot retries); a press during the seconds-short cleanup is asked to press again, and a boot during a press stays quiet. Since v0.7.24 the cleanup outcome is folded into the persistent update-outcome record (it survives restarts until the next update outcome, instead of flashing for one boot) and the sweep leaves `node.log`/`node.warn` machine lines in the Node-RED log, so an automatic deploy is always auditable.

### Drop-in model (since v0.6.0): the instance owns the values, the repo owns the structure

- **Carry-over:** when a downloaded node's id exists locally, every field the repo ships as a `${...}` placeholder keeps the locally-filled value. Code fields (`func`, `info`, `template`) are never carried — they always come from the repo. A GitHub update therefore never resets filled placeholders (the v0.4.0-woe, P0 in the old backlog). Since v0.6.1, `${...}` placeholders inside repo `func` code are filled too, using the values harvested from the carried fields (updater nodes excluded) — this covers the entity-id comparisons in `Sync cover state to dashboard toggles`. A placeholder name carried with two different local values is never guessed: it stays and is reported UNFILLED.
- **Unfilled report:** nodes that ship placeholders with no local counterpart (new nodes) are listed in the post-update toast, so nothing fails silently (v0.7.25: the status field is retired). Since v0.6.1 the report also covers `${...}` placeholders left inside a node's `func` code (no matching field value, or conflicting values).
- **Dropped report:** local-only nodes on this tab that the replace-all merge removes are listed too (drift visibility).
- **Explicit command:** the FM Somfy [Update] press always applies the pinned version, even when the local version already matches — that is what makes the bootstrap (import updater nodes only, then update) converge a filled instance onto the repo structure. Safety comes from validation, carry-over and rollback, not from version gating.
- **Palette pre-flight:** every deploy is preceded by `GET /nodes`; the update is refused if the new tab uses node types not installed on the instance (`tab`/`group` are editor constructs and exempt).
- **Snapshot + rollback:** the pre-update flows are kept in the updater's memory context (survives deploys, gone after a Node-RED restart). Until v0.7.24 a dashboard [Rollback last update] button re-deployed them; since v0.7.25 the rollback chain is protected dead code (the dashboard button is retired, the chain and snapshots remain, triggerable from the editor if ever needed). Since v0.7.12 the rollback re-reads `GET /flows` first so the POST carries a fresh rev — the snapshot's own rev goes stale as soon as anything else deploys, and a stale rev would 409 forever (HeishamonNR-ha-bridge reference pattern).
- **Version sync rule (harness-enforced):** `version.json` == tab node `info` marker == brain `VERSION` == Version-field `VERSION`. All four must be bumped together per release — v0.4.0/v0.5.0 shipped with the marker stuck at v0.3.0, which made the updater's integrity check refuse every self-update (fixed in v0.6.0, see CHANGELOG).

Optional Admin API settings (env vars, never committed): `SOMFY_ADMIN_BASE` (default `http://127.0.0.1:1880`), `SOMFY_ADMIN_USER` / `SOMFY_ADMIN_PASS` (only if the Admin API requires login). `WPU_ADMIN_*` are honored as fallback.

## Backlog (prioritized; one id-stable release per item)

### P0 — Drop-in replacement that preserves instance values
- Done in v0.6.0: merge carry-over in `somfyupd.brain` (see "Drop-in model"); future option remains runtime env resolution (`env.get('TAHOMA_HOST')` helper nodes) if the instance should carry no values at all.

### P1 — Generalize remaining house-specific values
- Done in v0.5.0: Tahoma device OIDs → `${TAHOMA_DEVICE_LUX_OID}` / `${TAHOMA_DEVICE_COVER_OID}` (see CHANGELOG).

### P2 — Install-on-a-new-instance guide
- Done: README "Install on a new instance" section (prerequisites, config-id repointing, placeholder checklist, bootstrap import, then self-update).

### P3 — Flow refactors (from the 2026-12-02 cross-tab audit)
1. Move the Humidity Delta duo (ui_numeric `Humidity Delta` `49c3b978953fb95a`, function `Humidity delta setpoint` `8449feef0457e754`) to NR-Climate: it stores `Climate.Humidity.Delta`, consumed by the Climate tab's WTW ventilation control (coordinate with the NR-Climate chat; NR-Climate lists this as its backlog item 4). Its old `Load on boot` companion (`7959359c92833e92`) was consolidated into the boot loader's `LOADS` table in v0.7.0.
2. Done in v0.7.0: 10x `Load on boot` consolidated into one `Load on boot (all widgets)` with a per-output `LOADS` table (id `fc59f9630da6600b` kept).
3. Template-ize the 4x `Switchtemp <room>` numerics + per-room `Functie <room>` nodes (also shrinks the hardcoded `ROOMS` map in the up/down router).
4. Split the shared `Zonwering & Klimaat` dashboard page (owned here) once NR-Climate gets its own page. (v0.7.14 renamed the page and re-laid-out its groups; v0.7.15 reverted the widget widths to 0 "auto" after the width-4 packing broke the page on phones — DB1 renders explicit widths as fixed pixels. Settings groups are 6-unit columns, update groups sit at the bottom next to Climate's.)
5. Subflow `Zonnescherm service` (`090dd6fdbc576709`) is dangling on the source instance (zero instances since the SubFlow Tahoma tab was removed); keep it excluded here. Delete or restore it on the instance.

### Done
- v0.2.0: genericization sweep (house-specific values → `${PLACEHOLDER}`, id-stable; see CHANGELOG).
- v0.3.0: bridge-style self-update section ([Check for updates] / [Update from GitHub]); see CHANGELOG.
- v0.4.0: 6x identical `Function up/down` consolidated into one topic-routed `Function up/down (all rooms)` (id `84a7abdf50f0331c` kept); see CHANGELOG.
- v0.5.0: Tahoma device OIDs → placeholders (P1); see CHANGELOG.
- v0.6.0: drop-in carry-over + palette pre-flight + snapshot/rollback + version-sync fix (P0); see CHANGELOG.
- v0.6.1: carry-over fills `${...}` placeholders inside repo `func` code (P0 gap found in the settings audit — without it the first update would have broken the dashboard toggle sync silently); see CHANGELOG.
- v0.6.2: catch node re-scoped to this updater's own http node (was `habridge.http`, a bridge leftover), button topics fixed, `somfyupd-bootstrap.json` one-time migration file added; see CHANGELOG.
- Docs: install-on-a-new-instance guide (P2).
- v0.7.0: 10x `Load on boot` consolidated into one boot loader (P3.2); see CHANGELOG.
- v0.7.1 - v0.7.13: NR 5.0.1 live-migration hardening - Admin API v2 + `Node-RED-Deployment-Type: full`, 60 s http timeout + scoped catch, persistent update status, CDN-staleness fixes ending in GitHub-API fetches, dead-toggle fix (ui_switch `topicType: str`), editor layout restore; see CHANGELOG.

## Import / merge model
This repo is the versioned source of the tab; merge into the running flow by node id. Node ids are unchanged from the source instance, so shared config nodes (MQTT broker, HA server) and link in/out contracts keep working. Since v0.2.0 house-specific values (Tahoma host, HA entity names, Z-Wave/MQTT topics) are `${PLACEHOLDER}`s — fill them in at deploy time, see "Deploy-time configuration".

## Test
`node test/harness.js` - structural assertions: tab node id/label, unique ids, wires stay in-tab, link contracts, config-id allowlists, owned ui_groups, no subflow instances, version.json semver. Plus updater fixtures since v0.6.0: version sync (version.json == tab info marker == brain VERSION == verfn VERSION), rollback wiring, the REAL carry-over and palette code executed against a filled-instance bootstrap fixture, and a full phase-by-phase brain simulation (update -> download -> merge -> palette -> deploy -> rollback). Since v0.6.1: func-placeholder fixtures (substitution, conflict refusal, orphan reporting) and E2E assertions that the deployed Sync node carries the instance entity ids while updater code deploys untouched. Since v0.6.2: catch-scope + button-topic assertions and `somfyupd-bootstrap.json` subset checks (exact copy of the tab's updater nodes, internally wired, placeholder-free), 222/222 -> 239/239 (v0.7.12: two-phase fresh-rev rollback; v0.7.13: owned() clu-prefix exemption tested against the REAL brain block + a foreign clu0066 ui_group in the live fixture that the merge must never drop; v0.7.14: page rename + full dashboard re-layout checks), 256/256 (v0.7.15: settings widgets back to width 0 "auto" — DB1 renders explicit widths as fixed pixels, which broke the page on phones — 6-unit settings groups, Update-group widget order aligned with Climate's, and the deploy-restart status self-heal: a `deploying <version>` marker written before the deploy POST is turned into a verdict by the boot verfn), 258/258 (v0.7.15 amendment: canvas-group member ids must reference existing nodes - the tab shipped 9 dead references the runtime pruned on every load), 260/260 (v0.7.16 group naming), 270/270 (v0.7.17 dead-global fixes + MIN_DAAL widget), 277/277 (v0.7.18 dead-node sweep: deadSweep strips the dangling Zonnescherm-service subflow from every deploy), 272 pass / 0 fail (v0.7.19: check button removed in favour of the one shared page check button; the brain keeps its payload-check dispatch, Update group exactly 4 widgets), 277 pass / 0 fail (v0.7.20: lastUpdate moved from node to FLOW context - node context is private per node in Node-RED, so the boot self-heal verdict never fired live; the boot fixtures model private per-node contexts and a cross-node regression heals the real brain-written marker via the shared flow store)., 279 pass / 0 fail (v0.7.21: the MIN_DAAL widget is renamed to "Min. daling (%/u)" and the boot loader gives it the display-default 1.0, matching the NR-Climate Sturing fallback - the widget no longer shows its minimum as if it were the active setting)., 282 pass / 0 fail (v0.7.22: deadSweep also strips the two legacy pre-0.6.6 Climate ui_spacer leftovers from the Somfy-owned Control group - they survived every merge because neither repo claimed them, and rendered as empty rows on the page)., 312 pass / 0 fail (v0.7.23: boot dead-node sweep - the boot inject feeds the brain, GET /flows check at every flow start, swept deploy with a fresh rev, bsPending marker, press/boot guards)., 318 pass / 0 fail (v0.7.24: durable cleanup logging - the verdict folds into the persistent lastUpdate record and the machine leaves node.log/node.warn audit lines)., 300 pass / 0 fail (v0.7.25: update buttons + status text retired bridge-style - somfyupd.ui.github/btn.update/btn.rollback gone from tab + bootstrap, verfn output 2 unwired but kept, group renamed "Somfy status" holding only the Version text, the brain keeps its update/rollback dispatches so the FM Somfy row button contract is untouched)., 355 pass / 0 fail (v0.7.26: wind retraction restored - the wind branch is the first branch inside the OnOff guard in all four room functions with per-family polarity, behavior-simulated against the REAL func code; the MIN_DAAL widget + setpoint + boot-loader row retired (dead since NR-Climate v0.6.28); the dead Kantoor/Garage chart feeders retired - the room chart keeps exactly the five live PV feeders, and the canvas-group member lists stay reference-clean).

`node test/migration-sim.js` - simulates the one-time live migration path (old filled flow + imported `somfyupd-bootstrap.json` → FM Somfy [Update] press → deploy → rollback) with the REAL brain code and asserts the first-update report (24 values kept, 8 code fills, 0 unfilled), 31/31 -> 34/34 (v0.7.18: the live fixture carries the dead Zonnescherm-service subflow; the sweep removes it from the deploy body and the toast reports it), 34/34 (v0.7.20: the brain sim keeps separate node-context and flow-context stores; the marker assert reads the flow store).
