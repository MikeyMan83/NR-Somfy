## [0.7.26] - 2026-12-26

### Fixed

- **Wind-retractie teruggeplaatst (regressie uit de v0.6.x-extractie).** Bevinding uit de cross-repo-audit (26 dec): de oude Tahoma-flow trok de schermen bij te veel wind automatisch in (zijn final-else fallback stuurde retract); bij de extractie naar NR-Somfy is alleen de hold-tak overgezet, dus met zon + warmte + te veel wind bleef alles staan en werd er nooit een commando gestuurd. v0.7.26 zet de wind-tak terug als EERSTE tak binnen de OnOff-guard van alle vier de kamertakken (Functie Woonkamer, 2e Verdieping, Slaapkamer, Gym): bij Wind_PV >= Wind_SP trekken de schermen van die kamer in, wat zon en warmte ook zeggen (windbeveiliging gaat voor schaduw). Per familie de juiste polariteit: awnings (woonkamer + keuken, Sunea-familie) intrekken met close_cover (HA open = uitgezet), zipscreens (balkondeur/-raam, gym, slaapkamer) met open_cover (HA closed = uitgezet). De wind-tak is de enige tak die niet-keuken-covers fysiek aanstuurt: de zon-takken blijven display-only (kitchen via de topic-router, zoals altijd), maar bij wind commanderen alle kamers hun covers via de topic-router (woonkamer + kitchen, balkondeur + balkonraam, slaapkamer, gym). Wind_PV/Wind_SP undefined (geen OWM-reading) valt NaN-safe door naar de bestaande takken; TahomaSwitch uit blijft stil; msg2 krijgt het wind-statusformaat "\u{1F4A8} <PV>/<SP> | <temp>\u00B0\u2192<setp>\u00B0". Bekende beperking (geldt ook voor de zon-logica): OWM wordt elke ~10 min gepold, dus de reactietijd op een windstoot is de poll-cadans.
- **Dode MIN_DAAL-widget geroyeerd.** Sinds NR-Climate v0.6.28 (delta-only WTW-regime) leest niets meer `Climate.Ventilation.MIN_DAAL`. Geroyeerd: de ui_numeric "Min. daling (%/u)" (a3f5d81c27b4e690), de setpoint-func (b7c9e21d4f8a6350) en boot-loader-rij 11 (outputs 11 -> 10; de LOADS-rij en de v0.7.21 display-default 1.0 zijn mee weg). Wind & Ventilatie houdt 3 widgets (Wind Woonkamer, Wind Zipscreens, Humidity Delta).

### Changed

- **Dode Kantoor/Garage-chart-feeders geroyeerd.** Functie Kantoor las het nergens geschreven `Climate.Office.Temperature`, Functie Garage het nergens geschreven `EvoHome.Garage_PV`: zes dode knopen (functie + change + debug per kamer) weg, de smoothing-node (04421a302892d6b4) voedt nu de 7 live kamertakken, de canvas-groep-ledenlijst is bijgewerkt en de Roomtemperature-chart houdt exact de 5 live PV-feeders (Slaapkamer, Woonkamer, Gym, 2eVerdieping, Babykamer). 158 -> 150 nodes (150 -> 142 op de tab).
- Versiemarkers 0.7.25 -> 0.7.26 (version.json, tab-info, brain VERSION, verfn VERSION; bootstrap gespiegeld, 9 knopen).

### Verified

- test/harness.js 300 -> 355 checks, alles groen. Nieuwe v0.7.26-sectie: structurele pins (wind-tak is per kamer de eerste tak binnen de OnOff-guard, per-familie msg1-polariteit) + gedragssims van de ECHTE kamertakken (windig+zon+heet -> intrekken in plaats van uit; kalm+zon+heet -> zon-deploy ongewijzigd; windig+donker+koud -> wind-tak; kalm+donker+koud -> bestaande retract; undefined wind -> NaN-safe fallthrough; TahomaSwitch uit -> stil; msg3 voedt altijd de chart). Retirement-asserts voor MIN_DAAL (widget/setpoint/boot-rij/default weg; geen node raakt het global nog aan) en Kantoor/Garage (6 knopen weg; geen Climate.Office/EvoHome.Garage-lezers; 5 live chart-feeders; smoothing 7 draden; canvas-groep-leden referentie-klaar). De v0.7.17/v0.7.21-MIN_DAAL-secties zijn omgezet naar retirement-asserts; de windvent-groepscheck pinnt 3 widgets. test/migration-sim.js ongewijzigd: 34/34 groen.

## [0.7.25] - 2026-12-15

### Changed

- **Update-knoppen + statusregel geroyeerd: FM's Somfy-rij-knop stuurt de machine (bridge-volgorde afgemaakt).** Na HeishamonNR-ha-bridge v1.5.4 (hele Update-groep) en NR-Climate v0.6.19 had alleen deze tab nog dashboard-eigen update-controls. Geroyeerd: [Update from GitHub] (somfyupd.btn.update), [Rollback last update] (somfyupd.btn.rollback) en de [Update status]-tekst (somfyupd.ui.github), uit de tab én de bootstrap (161 -> 158 nodes; 12 -> 9 bootstrap-knopen). De groep somfyupd.grp.update heet nu "Somfy status" en houdt alleen de Version-tekst (somfyupd.ui.version). De machine is onaangeraakt: FM's rij-knop (fm.tpl.upd.somfy) stuurt nog steeds {payload:'update', topic:'somfyupd'} naar somfyupd.brain en de hele fasenketen draait ongewijzigd. Brain out2 en verfn out1 zijn onbedraad (outputs behouden, bridge-patroon); de rollback-chain blijft als beschermde dood-code (snapshots worden nog steeds op elke rit genomen; one-click rollback is van het dashboard, handmatig uit de editor kan nog steeds).
- Versiemarkers 0.7.24 -> 0.7.25 (version.json, tab-info, brain VERSION, verfn VERSION; bootstrap gespiegeld, 9 knopen).
- User-facing strings in de brain herwoord: verwijzingen naar de dashboard-knoppen wijzen nu naar de FM Somfy-rij-knop (live pad: no-merged-flow/no-rev/Update-failed-herstarthints + de beschikbaarheidstoast "Tab update available: ... Press the Flow manager Somfy [Update]."), de rollback-hints in dood-code zijn komen te vervallen ("Rollback failed: ...", "Fields refresh after the restart.", "rollback state lost").

### Verified

- test/harness.js 318 -> 300 checks: de rollback-knopsectie is herschreven als retirement-asserts (btn.rollback bestaat niet, brain houdt zijn rollback-dispatch als dood-code), de knop-topic-loop is omgezet naar afwezigheids-asserts voor btn.update/btn.rollback/ui.github plus de FM-dispatch-contracten (check/update/rollback blijven in de brain), verfn out2 onbedraad-maar-2-outputs, de v0.7.14-groepsnaam "Somfy status", de v0.7.15-widgetverwachting nu alleen ui.version op order 1, en de deploy-sim assert: brain aanwezig ZONDER de geroyeerde rollback-knop in de deploy-set. Bootstrap-subsetchecks zijn dynamisch en sluiten de 9-knoop-spiegel automatisch in. test/migration-sim.js ongewijzigd gedrag: 34/34 groen (header-comments aangepast; de sim drukt de brain rechtstreeks met het FM-bericht).

## [0.7.24] - 2026-12-15

### Changed

- **Duurzame cleanup-logging.** Live-bevinding 15 dec: het v0.7.23-verdict leefde precies één boot; de Climate-press minuten later restarte de flows en het enige dashboard-spoor van de automatische full-flow deploy was weg. Twee wijzigingen:
  - verfn vouwt de cleanup-uitkomst nu in de persistente lastUpdate-regel: "... + boot cleanup removed N dead node(s) automatically (ui_spacer spacer, ui_spacer spacer)". Overleeft alle herstarts, wordt pas overschreven door de volgende update-uitkomst, en wordt nooit dubbel geappend (bsPending done-marker).
  - De boot-machine schrijft node.log/node.warn-regels in het Node-RED-systeemlog: "boot cleanup: sweeping N dead node(s): ..." bij de deploy, "boot cleanup: deploy ok (response landed before the restart)" / "connection dropped by the deploy restart - probable success" bij het resultaat, "boot cleanup: skipped (...)" + node.warn op de vier stille faalpaden (401 zonder credentials, GET-fout, legacy /flows-shape, parse-fout), en "boot cleanup: deploy HTTP 409 - nothing deployed, retried at the next boot". Een schone instantie blijft volledig log-stil: nul regels per herstart.
- Versiemarkers 0.7.23 -> 0.7.24 (version.json, tab-info, brain VERSION, verfn VERSION; bootstrap opnieuw gespiegeld, 12 nodes).

### Verified

- test/harness.js 312 -> 318 checks, alles groen: 3 nieuw structureel (verfn-fold, sweep-log, warn-sporen), 2 nieuw gedragssim (409-warn + schone boot zonder loggeluid), verfn-verdictsim omgezet naar de duurzame semantiek (3 -> 4 checks, incl. exact-eenmaal-persistentie over herstarts), v0.7.20-flowcontext-teller bijgewerkt naar 4 flow.set / 2 flow.get.
- test/migration-sim.js ongewijzigd: 34/34 groen.

## [0.7.23] - 2026-12-15

### Changed

- **Boot dead-node sweep: opruimen zonder tweede press** (Michael: "2x update is voor de gebruiker helemaal ruk"): de press die nieuwe sweep-code installeert draait altijd de OUDE brain (catch-22), dus een sweep die alléén in de update-machine vuurt kan pas op de eerstvolgende press draaien - een gelijke-versie re-press als vaste rollout-stap. v0.7.23 verhuist de check naar de boot: de bestaende boot-inject (payload 'boot', 8 s na elke flow-start) voedt nu ook somfyupd.brain, die via de Admin API GET /flows doet en alléén wanneer deadSweep iets vindt de geveegde set direct deploy't (volledige v2 full-deploy met verse rev). Schone instance: één loopback GET, géén deploy, géén toast, géén status-ruis; na een cleanup-deploy herhaalt de restart de check, vindt niets en stopt (convergeert per constructie). De uitkomst staat via de bsPending-marker (vóór de POST geschreven, v0.7.15-patroon) op de Update-statusregel bij de volgende boot ("Boot cleanup: removed N dead node(s) automatically"); 409/netwerkfouten zijn stil (de volgende boot retry't). Een press tijdens de luttele seconden dat de sweep loopt wordt geweigerd met een retry-hint; een boot tijdens een press doet niets (press gaat voor). Nul nieuwe nodes: alleen de inject-bedrading en de brain/verfn-funcs zijn gegroeid, dus geen layout- of palette-risico. Rollout: één [Update from GitHub], vanuit élke vertrekversie - het 0.7.22-brein ruimt de spacers al in de press-merge op, en het 0.7.23-brein ruimt automatisch op bij de boot erna.
- Versie-markers 0.7.22 -> 0.7.23 (version.json, tab-info, brain VERSION, verfn VERSION; bootstrap gespiegeld).

### Verified

- test/harness.js 282 -> 312 checks (30 nieuw: 9 structureel - boot-inject-trigger en -bedrading naar verfn + brain, bsflows/bsdeploy-fasen, bsPending-marker vóór de deploy-POST, press-guard, token-resume, verfn-verdict met done-marker - en 21 gedragssimulaties van de ECHTE brain + verfn: vuile instance boot -> GET -> geveegde POST met verse rev en full/v2-headers, gelande 200 behoudt de marker, 409 dropt hem, schone instance blijft volledig stil, press-weigering met retry-hint, boot zwijgt bij een lopende press, stille faalpaden (HTTP 500, ECONNRESET, geen lastUpdate-vervuiling), 401 -> token -> bsflows-resume met Bearer-header, verfn rapporteert eenmalig en markeert daarna done). test/migration-sim.js ongewijzigd groen (34/34; de press-path is onaangetast - de boot-entry is een nieuw, los berichtenpad).

## [0.7.22] - 2026-12-15

### Fixed

- **Legacy spacer-rijen van de pagina geveegd** (Michael: "An extra line was introduced between balkonraam en balkondeur"): de pre-0.6.6-Climate-dashboardherrichting liet twee `ui_spacer`-confignodes achter op de Climate-canvas, in de Somfy-eigende Control-groep op orders 7/8. Geen enkele merge claimde ze ooit (Somfy's owned() kijkt naar de eigen canvas; de Climate-merge deletet nooit local-only nodes), en sinds Balkondeur op order 7 staat (v0.7.14) rendert de order-7-spacer als lege rij tussen Balkonraam en Balkondeur (de order-8 als tweede lege rij eronder). deadSweep (v0.7.18-mechanisme) verwijdert nu ook de twee spacer-id's (e11e395809ffeeaa, f7052620bb07dad8) uit de deploy-set: pure confignodes, nul bedrading, 100% veilig. De eerstvolgende [Update from GitHub] ruimt ze op en bevestigt dat in de toast ("Dead node(s) removed").
- Versie-markers 0.7.21 -> 0.7.22 (version.json, tab-info, brain VERSION, verfn VERSION; bootstrap gespiegeld).

### Verified

- test/harness.js 279 -> 282 checks (3 nieuw: SPACERS-doelwit in de brain-bron, gedragssweep van de ECHTE deadSweep tegen een fixture met beide legacy spacers plus een onschuldige spacer die moet blijven, removed-rapportage). test/migration-sim.js ongewijzigd groen (34/34; de sim-fixture bevat de spacers niet).

## [0.7.21] - 2026-12-15

### Changed

- **MIN_DAAL-widget leesbaar gemaakt** (Michael: "waarom heet dit MIN_DAAL in de UI? Ziet er niet uit"): het dashboard-label wordt `Min. daling (%/u)` (interne key `Climate.Ventilation.MIN_DAAL` en alle bedrading ongewijzigd; de tooltip stond al goed).
- **Boot-display-default 1,0**: de boot-loader geeft de MIN_DAAL-widget 1,0 mee als er nog geen waarde in de file store staat (enige uitzondering op de "undefined = geen bericht"-regel). Eerder toonde de widget dan zijn minimum 0,2, wat niet de actieve waarde was (de NR-Climate-Sturing valt terug op 1,0). Via passthru schrijft de boot-waarde nu ook naar de file store, dus widget en Sturing kunnen niet meer uit de pas lopen.
- Versie-markers 0.7.20 -> 0.7.21 (version.json, tab-info, brain VERSION, verfn VERSION; bootstrap gespiegeld).

### Verified

- test/harness.js 277 -> 279 checks (2 nieuw: label-check + boot-default-check; de groepslabel-assert en de v0.7.17 widget-check zijn bijgewerkt naar het nieuwe label). test/migration-sim.js ongewijzigd groen.

# Changelog

All notable changes to the `Somfy Tahoma APIs` tab are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the tab version in `version.json` follows [Semantic Versioning](https://semver.org/).


## [Unreleased]

- Docs (14 Dec 2026): README node count corrected, 162 -> 161 (151 flow + 2 canvas groups + tab + ui_tab + 6 ui_groups; the file has 161 nodes, as the 0.7.x harness fixtures already asserted).

## [0.7.20] - 2026-12-10

### Fixed
- The boot self-heal verdict never fired live ("No self-update recorded on this instance yet." after every update). Root cause, found via the flow-manager context investigation and verified against the repo sources: Node-RED NODE context is private PER NODE. The brain wrote every lastUpdate marker (the v0.7.3 persistent status and the v0.7.15 'deploying <version>' in-flight markers) to somfyupd.brain's own node context, while somfyupd.verfn read its own, always-empty one - the two nodes could never see each other's state, in any store. All lastUpdate reads and writes now go through FLOW context (file store), mirroring NR-Climate's clu0013/clu0052 pattern, which is live-proven on the same instance ("Update deployed: ok, v0.6.9 (verified at boot)"). The brain-internal 'st' machine state stays in node context (same node, correct). Note: a [Rollback last update] to a pre-0.7.20 snapshot restores the old, broken verfn behaviour.

### Verified
- Harness 277 pass / 0 fail (v0.7.20: brain/verfn must not touch lastUpdate through node context; the brain writes exactly 7 outcomes via flow context; verfn reads the marker once from flow file context and persists 3 healed verdicts; the boot fixtures now model node context as private per node; new cross-node regression - the REAL brain writes the deploying marker, then verfn boots with an empty node context and must heal it via the shared flow store). Migration sim 34/34 unchanged in count (the brain now runs with separate node-context and flow-context stores; the marker assert reads the flow store).

## [0.7.19] - 2026-12-10

### Changed
- The Somfy [Check for updates] button is removed: one shared check button for the whole page (NR-Climate v0.6.10, WP update-tab v4.12.6 pattern). The Zonwering & Klimaat page showed two check buttons side by side (somfyupd.btn.check in the Somfy Update group + Climate's clu0001); since Climate v0.6.10 the single full-width [Check for updates] sits in its own "Update check" group ABOVE the two update groups and feeds BOTH updaters from its one output - its message carries payload 'check' (this brain's dispatch, unchanged) and topic 'check' (the Climate chain's check marker). The brain keeps its check phase untouched, so the shared button press still reports into the Somfy [Update status] line; the tab simply owns no check widget itself anymore. `somfyupd.btn.update`/`btn.rollback` renumber to order 3/4 in the Update group. The button disappears live automatically: the id-stable replace-all merge drops local-only owned nodes absent from the downloaded set and lists them in the dropped report ("Local-only node(s) removed: Check for updates"). Press Climate's [Update from GitHub] first (it lands the shared button) so the page never lacks a check button.

### Verified
- Harness 272 pass / 0 fail (v0.7.19: the check button must be absent, the brain must keep its `msg.payload === 'check'` dispatch for the shared button; Update group exactly 4 widgets in the Version 1 / Update status 2 / Update 3 / Rollback 4 order; counts auto-scaled with the node removal). Migration sim 34/34 unchanged (carried 24 + funcFilled 8, deploy exactly the 161 tab nodes).

## [0.7.18] - 2026-12-10

### Fixed
- Dead-node sweep in the merge (live-found 10 Dec via the HA bridge v1.5.1 update failure): the live flows carry a dangling subflow definition "Zonnescherm service" (`090dd6fdbc576709`) whose registration died with its internals. Node-RED never loads it, its type never enters the palette, and every FULL-flow deploy pre-flight (HA bridge v1.5.x: "node type(s) not in palette: subflow (Zonnescherm service)") refuses the deploy until it is gone. The updater merge is the only sanctioned full-flow deploy path, so `deadSweep` (in the brain carryOver block) now strips the dead definition, its leftover internals (`z == its id`) and any orphaned instances (`subflow:090dd6fdbc576709`) from the deploy set - targeted by id/type only, nothing else is ever removed - and reports them ("Dead node(s) removed: ..." in the toast and the persistent status line). The [Rollback last update] snapshot still contains the dead node, so rollback restores the true pre-update state. The first [Update from GitHub] press installs this code; the NEXT press performs the sweep and clears the blocker for the bridge update. No tab nodes changed; the harness "no subflow instances" rule for the repo tab is untouched (the dead one lives on the instance only).

### Verified
- Harness 270 -> 277 (+7: deadSweep defined in the carryOver block, called on st.merged, id/type/name match, report wiring, toast segment, and a unit fixture proving exactly the dead definition/internal/instance are removed while a healthy subflow survives). Migration sim 31 -> 34 (+3: the fixture instance carries the dead subflow, the deploy body is free of it, the toast reports the sweep; carried 24 + funcFilled 8 unchanged, deploy still exactly the 162 tab nodes).

## [0.7.17] - 2026-12-10

### Fixed
- Dead globals (backlog audit): `Sunscreen Light` read `Tahoma.Light_Down`/`Tahoma.Light_Up` and `function Wind Test` read `Wind.Woonkamer`/`Wind.Screens`/`Wind.Zipscreens` - none of those globals is written anywhere in NR-Somfy or NR-Climate, so every comparison was against `undefined` (always false): the Current State `Licht` text reported a permanent "Hold", and the wind debug outputs were all "Up". Both nodes now read the real setpoint globals their dashboard widgets write: `Sunscreen.Light_Down`/`Sunscreen.Light_Up` (Lux switch nodes) and `Sunscreen.Wind_Setpoint.Awning`/`.Zipscreens` (Woonkamer SP / ZipscreenSP). The zipscreens output also compared against the screens setpoint (copy-paste); fixed. Live effect is contained: the wind chain only feeds debug nodes, so the visible change is the `Licht` text reporting Up/Down/Hold for real; the cover automation (`Functie <room>`) always used the correct globals.

### Added
- MIN_DAAL setting widget for the WTW plateau stop (companion to NR-Climate v0.6.9): a `MIN_DAAL` ui_numeric (order 4 in the Wind & Ventilatie group, range 0.2-3.0, step 0.1, width 0) plus a `MIN_DAAL setpoint` function writing `Climate.Ventilation.MIN_DAAL` to the file store, boot-restored by row 11 of the consolidated boot loader (LOADS 10 -> 11 entries, outputs 10 -> 11). NR-Climate's Sturing reads the same global with a 1.0 %/h fallback, so the widget is purely additive until set.

### Verified
- Harness 260 -> 270 (+10: Sunscreen Light/Wind Test read the real setpoints, no node reads the dead globals, zipscreens copy-paste, MIN_DAAL widget shape/wiring/writer, boot-loader row 11). Migration sim 31/31 unchanged (carried 24 + funcFilled 8: the new nodes ship no placeholders). Markers: tab info, brain VERSION, verfn VERSION, version.json -> 0.7.17; `somfyupd-bootstrap.json` re-mirrored.

## [0.7.16] - 2026-12-10

### Changed
- Update-group identification (live-found: both update groups render side by side on the shared `Zonwering & Klimaat` page, and the Somfy one did not say what it updates while Climate's did): the update group is renamed `Update` -> `Somfy update` and the Version line reads "Running Somfy version <v>." instead of the generic "Running tab version <v>." (mirrors Climate's "Running climate version"). Buttons, tooltips, widget orders, widths and all updater logic untouched.

### Verified
- Harness 258 -> 260 (+2: verfn output 1 must read "Running Somfy version <version>"; the generic "Running tab version" string must be gone). Migration sim 31/31 unchanged. Markers: tab info, brain VERSION, verfn VERSION, version.json -> 0.7.16; `somfyupd-bootstrap.json` re-mirrored.

- Amendment before first install (2026-12-10, screenshot review): trim the trailing spaces from the Current State `Gym` text label (cosmetic). No version bump: v0.7.16 was never installed on the instance when amended (v0.6.7 amendment precedent).
## [0.7.15] - 2026-12-10

### Fixed
- Mobile responsiveness (live-found hours after v0.7.14): DB1 renders an explicit widget width as FIXED pixel units (width 4 = 192px) and never reflows them on narrow screens; only width 0 ("auto") fills the group and adapts. The v0.7.14 redesign sized all 22 settings widgets to width 4, which made the page cramped on phones. All 22 revert to width 0 (auto): Zon 6 numerics, Wind & Ventilatie 3, Control 7 switches, Current State 6 texts. The group split, orders and the page rename stay; the three settings groups become 6-unit columns (width "6") so the desktop packs them side by side; Current State stays 12 (full-width rows), Chart stays 28.
- Update-group widget orders (live-found): the v0.7.1 order set had Version and [Check for updates] both at order 1 with Update/Rollback at 3/4, inconsistent with Climate's sequence — visible now that both update groups render side by side. Somfy now uses the same sequence as Climate: Version 1, Update status 2, [Check for updates] 3, [Update from GitHub] 4, [Rollback last update] 5.
- Stale Update status after a successful self-update (live-found on both updaters): the deploy POST restarts the flows before the brain can write the outcome to file context, so the status line kept showing the last RECORDED outcome forever ("No self-update recorded" / the previous failure) while the Version widget already ran the new version. The brain now writes a `deploying <version>` marker to file context BEFORE the deploy POST (update + rollback paths; the update-409 path also persists its outcome now). At boot verfn turns the marker into a verdict: target == running version -> "ok, running <version> (verified at boot)"; "rollback" -> rolled back; anything else -> "did NOT complete". The heal needs the new code on both ends of a deploy, so the 0.7.14 -> 0.7.15 transition itself still shows the old status; one more [Update from GitHub] press on 0.7.15 (equal-version re-apply, bootstrap rule) makes the status line correct.
- Markers: tab info, brain VERSION, verfn VERSION, version.json -> 0.7.15; `somfyupd-bootstrap.json` re-mirrored (13 nodes, exact copies).
- Amendment after first install (2026-12-10, live flows (15) audit): the tab shipped 9 dead canvas-group member references (5 in the Control group, 4 in the Zonneschermen group) pointing at node ids that exist nowhere. The runtime prunes them on every load, so each deploy rewrote both group nodes and the repo state could never stick. All 9 pruned; no version bump (the change is invisible on the dashboard - the runtime had already pruned them). New harness invariant: every canvas group's member ids must exist in the tab.

### Verified
- Harness 258/258 (+19: width-0 revert on all 22 settings widgets, 6-unit settings groups, Update-group 1-5 order, deploying-marker-before-POST on update + rollback, verfn boot self-heal sim with match/rollback/incomplete/plain-restore; amendment +2: canvas-group member ids must reference existing nodes). Migration sim 31/31 unchanged.

## [0.7.14] - 2026-12-10

### Changed
- Dashboard redesign of the shared page (live-found: every settings widget shipped at width 0, so DB1 stacked 11 sliders into one tall Input column; the Update group sat mid-page at order 3; Current State was 9 full-width rows). Page renamed `Zonneschermen` -> `Zonwering & Klimaat` (the earlier recorded preference; the page keeps its ui_tab id and order 14, so Climate's clu0066.tab reference is untouched). Groups: `Input` -> `Zon` (Lux Down/Up + the four Switchtemp sliders, width 4 -> three per row); NEW group `somfy.grp.windvent` "Wind & Ventilatie" (Wind Woonkamer, Wind Zipscreens, Humidity Delta, width 4); `Control` widened to 12 with the Sturing Aan/uit master switch moved in as order 1, room toggles renumbered 2-7 at width 4; Current State texts at width 4, the leftover ui_spacer removed; Chart and Current State keep their positions (orders 4-5); `Update` moves to order 6 (bottom) so it renders side by side with Climate's update group at order 7. Runtime untouched: wires, funcs, topics and node ids all preserved; widget moves are config-only (group/order/width).
- Markers: tab info, brain VERSION, verfn VERSION, version.json -> 0.7.14; `somfyupd-bootstrap.json` re-mirrored (13 nodes, exact copies incl. the order-6 Update group).

### Verified
- Harness 239/239 (+17: page rename, six-group map, Zon / Wind & Ventilatie / Control / Current State widget placement and width checks, no-spacer rule; live fixture clu0066 now order 7). Migration sim 31/31 unchanged.

## [0.7.13] - 2026-12-10

### Fixed
- Foreign-kit ownership exemption (with NR-Climate v0.6.4): the merge's `owned()` claimed every `ui_group` on the Zonneschermen dashboard page. The Climate updater now ships its own labeled "Climate update" group (`clu0066`) on that same page, so the next Somfy update would have deleted it from the live flows. `owned()` now never claims `clu`-prefixed nodes (extractable `[owned:begin]/[owned:end]` block); the carry-over report's dropped list would have named it. Rollout order matters: update Somfy (this release) before updating Climate, so the merge that installs the exemption is executed by a brain that already has it; the wrong order self-heals with a Climate [Update from GitHub] re-run.
- Markers at 0.7.13. Harness 222/222 (+ the dropped-fixture now proves the exemption: without it the report names "Climate update"), migration sim 31/31.


## [0.7.12] - 2026-12-10

### Fixed
- Four-repo consistency round (with HeishamonNR-ha-bridge, NR-Climate and HeishamonNR-update-tab): [Rollback last update] re-deployed the pre-update snapshot with the rev captured at update time. If anything else deployed in between (an editor change, another tab's update), that rev was stale and the rollback POST would 409 forever. The rollback now re-reads `GET /flows` first (new `rbflows` phase) and POSTs the snapshot with a fresh rev — the pattern already proven live in HeishamonNR-ha-bridge v1.4.0. The token phase resumes `rbflows` when the rollback hit a 401 re-auth.
- A rollback 409 (near-impossible now) gets its own actionable sentence on toast + status field instead of the generic "Update failed" wrapper; a failed rollback no longer leaves the rollback flag set (previously a later update deploy could be misreported as a rollback result).
- Markers at 0.7.12. Harness 217/217, migration sim 31/31. Deploy via [Check for updates] / [Update from GitHub].


## [0.7.11] - 2026-12-10

### Fixed
- v0.7.9's grid re-sort destroyed the original logical adjacency (wires criss-crossing). Layout now restores the **original 2026-12-02 baseline coordinates** for every surviving node (140 nodes, matched by id); only the nodes added since (the 13-node `somfyupd.*` updater set + `2fba24c380b607bd`) are placed in their own column at the right edge. Config nodes (tab/ui_tab/ui_group/group) carry no coordinates. Zero overlaps; ids/wires untouched. Harness 214/214, sim 30/30.
- Markers at 0.7.11. Deploy via [Check for updates] / [Update from GitHub].


## [0.7.10] - 2026-12-10

### Fixed
- [Check for updates] could still report a stale version ("up to date (0.7.7)") because version.json was fetched from raw.githubusercontent, whose per-PoP edge caches ignore the request-side no-cache header. Both `version.json` and the tab file are now fetched from the **GitHub API contents endpoint** (`api.github.com/repos/MikeyMan83/NR-Somfy/contents/…`, ~60 s cache, base64 envelope decoded in the brain), so version and tab always come from the same fresh source and can never skew across edges. The `flowUrl` pin check accepts both the raw and API prefixes pinned to this repo.
- Harness 214/214, migration sim 30/30. All four version markers at 0.7.10; bootstrap re-mirrored.


## [0.7.9] - 2026-12-10

### Changed
- Editor layout tidied (cosmetic only, ids/wires untouched): all 153 on-tab nodes re-gridded in rough reading order (8 columns, 240x90 pitch, from 120,120) — was scattered over x 0-4040 / y 0-1820 with 2 overlapping nodes, now 0 overlaps.
- Markers at 0.7.9. Harness 213/213, migration sim 30/30. Deploy via [Check for updates] / [Update from GitHub].


## [0.7.8] - 2026-12-10

### Fixed
- Version-skew retry still hit the stale raw edge (Fastly ignores request-side no-cache for raw objects): on skew the brain now retries the tab download **once via the GitHub API contents endpoint** (`api.github.com/repos/…/contents/zonneschermen-tab.json`, ~60 s cache, base64 envelope which the brain decodes) instead of the same raw URL; only a second mismatch fails, naming both versions.
- Harness 213/213 (API-fallback + base64-decode static checks), migration sim 30/30 (skew → API retry → base64 envelope proceeds; second skew → clear failure). All four version markers at 0.7.8; bootstrap re-mirrored.


## [0.7.7] - 2026-12-10

### Fixed
- "No reaction to control buttons" after the v0.7.6 deploy: the six room ui_switches had `topicType: "msg"` (inherited from the original `topic: "topic"` passthrough config), so DB1's `beforeSend` evaluated `msg.<roomkey>` → undefined and emitted **no topic** — the v0.4.0 router's `ROOMS[msg.topic]` lookup then dropped every manual toggle. All six room switches now have `topicType: "str"`, emitting the literal room key (`woonkamer`, `kitchen`, …). Verified against node-red-dashboard DB1 `ui_switch.js` (`evaluateNodeProperty(config.topic, config.topicType || "str", …) || node.topi`).
- Harness 210/210 (asserts all 6 router switches have topicType str + topic in ROOMS). All four version markers at 0.7.7. Deploy via [Check for updates] / [Update from GitHub] — no bootstrap import needed this time.


## [0.7.6] - 2026-12-10

### Added
- Observability for the self-updater (the deploy kept not applying with no visible error): new debug node `somfyupd.debug` ("updater HTTP traffic") fanned out from `somfyupd.http`, so every Admin API/GitHub response (with statusCode) shows in the debug sidebar; the brain now also `node.log`s each phase and every response status (`[NR-Somfy] button/ver/flow/GET /flows/GET /nodes/deploy POST … HTTP <code>`) plus `FAIL:` lines, visible in the Node-RED runtime log.
- Updater set is now 13 nodes (bootstrap file re-mirrored). Harness 204/204 (debug wiring + log markers), migration sim 28/28 (node mock injected). All four version markers at 0.7.6.


## [0.7.5] - 2026-12-10

### Fixed
- [Check for updates] kept reporting a stale version after a push: raw.githubusercontent.com ignores `?t=` cache-busters (objects are cached per path, max-age=300, and per edge PoP), so the NAS could be served an old version.json from its edge while other PoPs serve the new one. All GitHub raw fetches (version.json, tab download, skew retry) now send `Cache-Control: no-cache` + `Pragma: no-cache`, forcing revalidation against the origin.
- Harness 195/195 (no-cache header checks, sim-level on the version.json fetch), migration sim 28/28. All four version markers at 0.7.5; somfyupd-bootstrap.json re-mirrored.


## [0.7.4] - 2026-12-10

### Fixed
- "Update failed: file version does not match version.json" right after a push: raw.githubusercontent can serve `version.json` and `zonneschermen-tab.json` from different cache states during the ~4 min CDN lag, so the integrity check saw a skewed pair. The brain now retries the tab download once with a fresh cache-buster and a legible status line ("Version skew ... retrying download once..."); only a second mismatch fails, with a message that names both versions and points at the stale CDN mix.
- Harness 194/194 (static flowRetries check), migration sim 28/28 (skew -> exactly one re-download -> clear failure; clean retry proceeds). All four version markers at 0.7.4; somfyupd-bootstrap.json re-mirrored.


## [0.7.3] - 2026-12-10

### Changed
- Strengthened the update checkup (toasts disappear, dashboard widgets reset on restart):
  - every updater phase now also writes the persistent **Update status** ui_text (`somfyupd.ui.github`), including button press ("Checking GitHub for updates...") and Admin-API auth;
  - success, failure and rollback outcomes are persisted to file context as `lastUpdate`;
  - the boot path (`somfyupd.boot` -> `somfyupd.verfn`, now 2 outputs) restores both the Version field and the last update outcome into the Update status field after every restart, so the result of [Update from GitHub] is always visible, not just a transient toast.
- Harness 193/193 (verfn 2-output wiring, lastUpdate persistence, sim-level check), migration sim 24/24. All four version markers at 0.7.3; somfyupd-bootstrap.json re-mirrored.


## [0.7.2] - 2026-12-10

### Fixed
- Deploy POST still not applied on NR 5.0.1 after the v0.7.1 v2 fix (live export byte-stable, status stuck at "Deploy sent..."): diffed against the working HeishamonNR-update-tab reference (wpu0030/wpu0096), which always sends `Node-RED-Deployment-Type: full` on the POST /flows headers. The brain now sends that header on both the deploy POST and the rollback POST, alongside `Node-RED-API-Version: v2` and `{flows, rev}`.
- Raw URL verified correct (`https://raw.githubusercontent.com/MikeyMan83/NR-Somfy/main/`; version.json, zonneschermen-tab.json, somfyupd-bootstrap.json all present on main) — no change needed there.
- Harness 187/187 (asserts Deployment-Type full on deploy + rollback, sim-level header checks), migration sim 23/23. All four version markers at 0.7.2; somfyupd-bootstrap.json re-mirrored.


## [0.7.1] - 2026-12-10

### Fixed
- Self-updater deploy step silently did nothing on NR 5.0.1 (status stuck at "Deploying...", no toast, flows byte-identical after 3 attempts): the brain talked to the Admin API in legacy mode — GET /flows without `Node-RED-API-Version: v2`, so `rev` stayed undefined and the deploy POST fell back to a plain full-flows array without the v2 header/rev. The brain now requests v2 on both GET /flows calls, hard-refuses a legacy plain-array response, and always deploys as `{flows, rev}` with the v2 header (same trust model as the working HeishamonNR-update-tab wpu0010 path). 409 rev-conflict handling unchanged.
- The shared http node (`somfyupd.http`) now has an explicit 60 s timeout; the catch node scoped to it surfaces a lost/timed-out deploy as an "Update failed: ..." toast + status line, so a dead request can never look like a silent hang again.
- Before the deploy POST the status line now reads "Deploy sent. Flows are restarting - the version widget refreshes after the restart." so a success whose response dies in the flow restart stays legible.
- Layout: ui_group `Update` (`somfyupd.grp.update`) order 2 -> 3 (was colliding with `Control`, order 2, on page `21daaeaaf5421973`); applied in both `zonneschermen-tab.json` and `somfyupd-bootstrap.json`.
- Carry-over model, owned()/tab filtering, snapshot/rollback, and the 12-node updater set unchanged. Harness extended (v2 header + rev on GET/POST, timeout, ui_group order uniqueness, legacy-refusal sim): 185/185; migration sim expects the v2 deploy request: 22/22.


## [0.7.0] - 2026-12-03

### Changed
- P3.2: consolidated the 10x identical `Load on boot` functions into one `Load on boot (all widgets)` (`fc59f9630da6600b`, id kept): 10 outputs, one per dashboard widget, driven by a `LOADS` table of [global key, topic]; identical semantics (a widget whose global is undefined gets no message). The single boot inject now wires only to this node. Removed: `e8660d1ec87c96d8`, `53c81259b50a3bc6`, `ce30ea766d1df381`, `6d53be31c0ceac42`, `073a7c176b409c76`, `278b2c8a8ad91b5b`, `83954201d5216263`, `3e5d0dc7cbc14ac7`, `7959359c92833e92` (the latter was also the boot half of the Humidity Delta trio — P3.1 now reduces to moving the ui_numeric + setpoint function to NR-Climate). Node count 168 -> 159 (on-tab 161 -> 152); harness 173/173, migration sim 19/19. Structure-only change: carry-over merge maps values by surviving node id, so migrating instances keep their filled values.


## [0.6.2] - 2026-12-03

### Fixed
- `Catch: HTTP errors` (`somfyupd.catch`) was scoped to `habridge.http` - a node id from the HeishaMoNR ha-bridge tab, not this tab (copy-paste leftover from the trust-model port). On an instance without that node, HTTP failures during an update were swallowed silently (the brain would stall with no toast); on an instance with it, the bridge's http errors would be injected into the updater brain. Scope is now `somfyupd.http`, this updater's own shared http node.
- Button topics still said `habridge` (same port leftover; cosmetic - the brain gates on `msg.payload`, never `msg.topic`). Now `somfyupd`.

### Added
- `somfyupd-bootstrap.json`: the 12-node updater set (Update dashboard group + updater brain/http/catch/toast/buttons/version/boot, zero house values, wires all internal, references resolve against the existing live tab and ui_tab ids). This is the one-time drop-in for an instance still running the old flow: import just this file, deploy, and press [Update from GitHub] - the existing tab and its values are NOT removed first; the carry-over merge needs them in place to fill the repo's `${...}` placeholders. The harness asserts the bootstrap file stays an exact subset of the pinned tab.
- `test/migration-sim.js`: runs the REAL brain through the exact live-migration path (old filled flow + imported bootstrap nodes -> update -> merge -> deploy -> rollback) and asserts the expected first-update report (24 values kept, 8 code fills, 0 unfilled, 168 deployed nodes, Sync node func carrying the instance entity ids). 19/19.


## [0.6.1] - 2026-12-03

### Fixed
- Carry-over blind spot for house values inside repo code (P0, found in the pre-migration settings audit): the entity-id comparisons in `Sync cover state to dashboard toggles` (`337c6178de1af2a1`) ship as `${HA_COVER_*}` placeholders, but code fields never take the local node's value - the first self-update would have deployed literal `${HA_COVER_*}` strings that match no entity, silently breaking the HA-to-dashboard toggle sync for all six screens (commands kept working; nothing was reported). While filling fields the updater now records every placeholder name -> local value, then substitutes those values into downloaded `func` code (updater nodes excluded) and reports the fill count in the toast/status. A name carried with two different local values is never guessed: the placeholder survives and is reported UNFILLED; the unfilled report now also scans `func` code of non-updater nodes.
- Harness: the bootstrap fixture asserts no placeholder survives in any non-updater `func` after merge; the E2E simulation asserts the deployed Sync node carries the instance entity ids while the updater's own code deploys untouched; new fixtures cover func substitution, conflict refusal and orphan func placeholders.


## [0.6.0] - 2026-12-03

### Added
- Drop-in self-update (P0): merge carry-over in `NR-Somfy updater` (`somfyupd.brain`). When a downloaded node's id exists locally, every field the repo ships as a `${...}` placeholder keeps the locally-filled value; code fields (`func`, `info`, `template`) always come from the repo. A GitHub update no longer resets filled placeholders. The post-update toast/status reports the number of values kept, the nodes that still have unfilled placeholders (new nodes without a local counterpart) and the local-only nodes removed by the replace-all merge (drift visibility).
- [Update from GitHub] is now an explicit command that always applies the pinned version, even when the local version already matches. This is what makes the bootstrap converge (import the updater nodes onto a filled instance, press update); safety comes from validation, carry-over and rollback, not from version gating. [Check for updates] remains informational.
- Updater safety kit backported from ClimateNR v0.4.0: palette pre-flight (`GET /nodes`) before every deploy, refusing the update if the new tab uses node types not installed (`tab`/`group` are editor constructs and exempt, see Fixed); pre-update snapshot in the updater's memory context; new [Rollback last update] button (`somfyupd.btn.rollback`, new Update-group member) re-deploying the snapshot through the same atomic `POST /flows` path. Node count 167 -> 168 (on-tab 160 -> 161); all other node ids, wires and link contracts unchanged.
- Harness: version-sync assertions (version.json == tab node info marker == brain `VERSION` == Version-field `VERSION`), rollback wiring, and updater fixtures that execute the REAL carry-over/palette code from the brain against a filled-instance bootstrap fixture, plus a phase-by-phase brain simulation (update -> download -> merge -> palette -> deploy -> rollback). 37 -> 87 checks.

### Fixed
- Version markers were stale since v0.3.0: the tab node `info` marker and both hardcoded `VERSION` constants (brain, Version field) still said v0.3.0 while `version.json` said 0.5.0, so the updater's integrity check ("file version does not match version.json") would have refused every self-update. All four markers now move together per release, enforced by the harness.

### Changed
- README backlog reprioritized: P0 drop-in self-update that preserves instance values (placeholder resolution via env or merge carry-over), P1 generalize Tahoma device OIDs, P2 install-on-a-new-instance guide, P3 remaining flow refactors. Docs only; no flow change.
- README gained an "Install on a new instance" guide (P2): prerequisites, config-id repointing, placeholder checklist, bootstrap import, self-update.


## [0.5.0] - 2026-12-02

### Changed
- P1 generalize: Tahoma device OIDs in the 4 API request URLs replaced with `${TAHOMA_DEVICE_LUX_OID}` (×2) / `${TAHOMA_DEVICE_COVER_OID}` (×2) placeholders — the last house-specific literals in the tab. Id-stable, node count unchanged (167), harness 37/37.


## [0.4.0] - 2026-12-02

### Changed
- Consolidated the 6x identical `Function up/down` nodes into one config-driven router `Function up/down (all rooms)` (`84a7abdf50f0331c`, id kept): 6 outputs, one per room's `Sunscreen <room>` node, routed by `msg.topic` via a ROOMS map; same `close_cover`/`open_cover` logic and `_uiSync` guard, unknown topics drive nothing.
  - The 6 per-room ui_switches now carry their room as `topic` (`woonkamer`, `kitchen`, `balkondeur`, `balkonraam`, `gym`, `slaapkamer`); `Functie Woonkamer` output 1 tags its direct Kitchen path with `topic: 'kitchen'` (its Woonkamer path still goes through the Woonkamer switch, which re-emits with its own topic).
  - Removed duplicate nodes: `f3b1a9e2c6d74b58`, `f598774a90835f0e`, `d2d6f0940241b9ae`, `a146402c0d678e74`, `097084ecc724f3dc`. Node count 172 -> 167 (on-tab 165 -> 160); all surviving ids, wires and link contracts unchanged (harness green).


## [0.3.0] - 2026-12-02

### Added
- Bridge-style self-update section on the tab (HeishamonNR-ha-bridge pattern), in a new dashboard ui_group `Update` (`somfyupd.grp.update`): [Check for updates] / [Update from GitHub] buttons, updater function `NR-Somfy updater` (`somfyupd.brain`), one shared http-request node, catch, toast, and Version / Update status fields.
  - Trust model: loopback-only Admin API (`SOMFY_ADMIN_BASE`, default `http://127.0.0.1:1880`), optional credentials via `SOMFY_ADMIN_USER` / `SOMFY_ADMIN_PASS` env vars, pinned `raw.githubusercontent.com/MikeyMan83/NR-Somfy/main/` URLs with cache-busters.
  - The merge replaces only this tab's nodes (id-stable; link in `Wind` and config-id contracts untouched), refuses dashboard-framework switches, validates the downloaded file's tab `info` version marker against `version.json`, and rescues the pinned MQTT broker / HA server config ids if absent locally.
- Tab node `info` now carries the version marker (`v0.3.0`) used by the updater's integrity check.
- Harness: node counts updated (172 total / 165 on tab), `somfyupd.grp.update` added to owned ui_groups.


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
