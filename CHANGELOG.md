# Changelog

All notable changes to the `Somfy Tahoma APIs` tab are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the tab version in `version.json` follows [Semantic Versioning](https://semver.org/).

## [0.2.0] - 2026-12-02

### Security
- Removed the internal Tahoma local API IP from this public repository: replaced with the `${TAHOMA_HOST}` placeholder in the 5 Tahoma API request URLs and in README. Treat the previous value as exposed.

### Changed
- First genericization sweep, id-stable (all 161 node ids, wires and link contracts unchanged; node count still 161; harness green 34/34):
  - Tahoma local API host in http request URLs replaced with `${TAHOMA_HOST}` (port 8443 kept literal).
  - HA cover/sensor entity names replaced with `${HA_COVER_*}` / `${HA_SENSOR_LUX}` placeholders.
  - Z-Wave wall-button scene topics exposing room and device names replaced with `${ZW_NODE_LIVINGROOM}` / `${ZW_DEVICE_LIVINGROOM_BUTTONS}` placeholders.
  - MQTT blinds automatic-control topics replaced with `${MQTT_BLINDS_COMMAND_TOPIC}` / `${MQTT_BLINDS_STATE_TOPIC}` placeholders.
- House-specific values are now supplied at deploy time; see README "Deploy-time configuration".

## [0.1.0] - 2026-12-02

### Added
- Baseline extracted from flows export 2026-12-02. First working extraction: 1:1, node ids unchanged; refactors and dashboard split deliberately deferred so the baseline stays reviewable.
- `zonneschermen-tab.json`: 161 nodes = 155 flow nodes on tab `Somfy Tahoma APIs` + tab node + ui_tab `Zonneschermen` + ui_groups Input/Current State/Chart/Control.
- Byte-verified: sha256 of the extraction matches the source instance export anchors.
- Cross-tab audit documented in README backlog: the Humidity Delta trio (ui_numeric + setpoint function + Load on boot) stores `Climate.Humidity.Delta` for the Climate tab's ventilation control and is a move candidate to NR-Climate; subflow `Zonnescherm service` is dangling on the instance and excluded here; 10x Load on boot, 6x Function up/down and 4x Switchtemp are consolidation candidates.
- Added `test/harness.js` structural harness.
