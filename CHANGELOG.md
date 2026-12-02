# Changelog

## 0.1.0 - 2026-12-02

- Baseline extracted from flows export 2026-12-02. First working extraction: 1:1, node ids unchanged; refactors and dashboard split deliberately deferred so the baseline stays reviewable.
- `zonneschermen-tab.json`: 161 nodes = 155 flow nodes on tab `Somfy Tahoma APIs` + tab node + ui_tab `Zonneschermen` + ui_groups Input/Current State/Chart/Control.
- Byte-verified: sha256 of the extraction matches the source instance export anchors.
- Cross-tab audit documented in README backlog: the Humidity Delta trio (ui_numeric + setpoint function + Load on boot) stores `Climate.Humidity.Delta` for the Climate tab's ventilation control and is a v0.2.0 move candidate to ClimateNR; subflow `Zonnescherm service` is dangling on the instance and excluded here; 10x Load on boot, 6x Function up/down and 4x Switchtemp are consolidation candidates.
- Added `test/harness.js` structural harness.
