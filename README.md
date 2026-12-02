# SomfyNR

Zonneschermen (Somfy Tahoma) Node-RED flow tab, extracted from a HeishaMoNR-based Node-RED instance (NR 5.0.1, dashboard DB1).

- `zonneschermen-tab.json` - complete flow tab `Somfy Tahoma APIs` (163 nodes + tab node + `Zonneschermen` dashboard ui_tab): per-screen dashboard switches, the x6 identical `Function up/down` nodes feeding HA `api-call-service` cover nodes, Tahoma local-API status polling, MQTT in/out, wind-alarm link-in.
- `version.json` - tab version; bump on every change (same protocol as HeishamonNR-update-tab).

Model: repo is the versioned source of the tab; merge into the running flow by node id (shared config - mqtt-broker, HA server - always stays local). House-specific values still baked in (entity names, Dutch labels, 10.0.0.161): genericize before wider sharing. Backlog: consolidate 6x up/down to 1, template-ize the 4x Switch / 4x setpoint / 12x Load-on-boot.
