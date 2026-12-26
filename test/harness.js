#!/usr/bin/env node
'use strict';
/* SomfyNR structural harness.
 * Asserts the invariants of the zonneschermen-tab.json flow export before release.
 * Run from the repo root: node test/harness.js
 * v0.6.0: also asserts the updater's version sync (version.json == tab info marker
 * == brain VERSION == verfn VERSION) and exercises the REAL carry-over and
 * palette-pre-flight code from somfyupd.brain against fixtures.
 * v0.6.1: also asserts func-placeholder handling in the carry-over: field-derived
 * values are substituted into repo func code, conflicts are refused, orphans are
 * reported, and the E2E deploy carries the Sync node's entity ids while the
 * updater's own code stays untouched.
 * v0.6.2: also asserts the catch node is scoped to this updater's own http node
 * (was habridge.http, a bridge leftover), button topics say somfyupd, and the
 * somfyupd-bootstrap.json one-time migration file stays an exact, placeholder-
 * free, internally-wired subset of the pinned tab.
 * v0.7.16: also asserts the update group names itself (group "Somfy update",
 * Version line "Running Somfy version") - symmetry with Climate's explicit labels.
 * v0.7.17: also asserts the dead-global fixes (Sunscreen Light reads Sunscreen.Light_*,
 * Wind Test compares against Sunscreen.Wind_Setpoint.*) and the MIN_DAAL setting
 * widget (numeric + setpoint func + boot-loader row 11) for NR-Climate's v0.6.9.
 * v0.7.18: also asserts the dead-node sweep (deadSweep in the brain's carryOver
 * block, called on st.merged in the merge phase, reported in toast + status):
 * the dangling Zonnescherm-service subflow (090dd6fdbc576709) must be stripped
 * from the deploy set (it blocks every full-flow pre-flight, e.g. HA bridge).
 * v0.7.19: the Somfy [Check for updates] button is GONE - one shared check
 * button (NR-Climate v0.6.10 clu0001, full-width group above the update groups)
 * feeds both updaters; this brain keeps its payload 'check' dispatch so the
 * shared button press still lands here, but owns no check widget itself.
 * v0.7.21: also asserts the MIN_DAAL widget rename (UI label "Min. daling (%/u)"
 * instead of the internal variable name) and the boot-loader display-default 1.0
 * (matches the NR-Climate Sturing fallback; the widget no longer shows its minimum).
 * v0.7.22: also asserts the extended dead sweep: the two legacy Control-group
 * ui_spacer leftovers (pre-0.6.6 Climate dashboard, zero wiring) must be
 * stripped from the deploy set (they rendered as empty rows on the page).
 * v0.7.23: also asserts the boot dead-node sweep (the boot inject feeds the
 * brain too; bsflows/bsdeploy phases GET /flows at every flow start and
 * deploy the swept set only when deadSweep finds something): the press that
 * installs new sweep code always runs the OLD brain (catch-22), so a sweep
 * inside the update machine needed a second, equal-version press before -
 * at boot it lands with the very update that ships it. Silent on clean
 * instances, bsPending outcome marker + verfn verdict, silent failure paths,
 * press/cleanup mutual guard.
 * v0.7.24: also asserts the durable cleanup logging: the outcome folds into
 * the persistent lastUpdate record (survives restarts, never appended
 * twice) and the machine leaves node.log/node.warn traces - while a clean
 * boot stays completely log-silent.
 * v0.7.26: also asserts the restored wind retraction (the legacy Tahoma flow
 * retracted the screens in strong wind; the v0.6.x extraction had kept only
 * the hold branch): at/above the wind setpoint every room function retracts
 * its covers as the FIRST branch inside the OnOff guard, with per-family
 * polarity (awnings close_cover, zipscreens open_cover) - plus the
 * retirement of the MIN_DAAL widget (dead since NR-Climate v0.6.28) and of
 * the Kantoor/Garage chart feeders (their temperature sources are never
 * written anywhere).
 */
const fs = require('fs');
const path = require('path');

const CFG = {
  harnessName: 'SomfyNR harness',
  tabFile: 'zonneschermen-tab.json',
  totalNodes: 150,
  tabNodes: 142,               // flow nodes with z == tabId (v0.7.26: MIN_DAAL + Kantoor/Garage nodes retired)
  tabId: '743a62898f598be4',
  tabLabel: 'Somfy Tahoma APIs',
  ownedUiTab: '21daaeaaf5421973',           // ui_tab "Zonneschermen"
  ownedGroups: ['11b8876a7b7e5539', 'somfy.grp.windvent', 'cdd6bc3a70d5012e', '85e909c93386b7a6', 'a2e65bc36447190d', 'somfyupd.grp.update'],
  allowedBrokers: ['92e5b2c.00a8b5'],
  allowedServers: ['221b27c7aa8b6e72'],
  requiredLinkIns: [
    { id: 'c23caaad5005c3ce', links: ['f0556cd2fb75c2e1'] }, // Wind, fed by ClimateNR
  ],
  crossTabLinkRefs: ['f0556cd2fb75c2e1'],
  forbidLinkOuts: true,
};

let pass = 0, fail = 0;
const failures = [];
function check(cond, msg) { if (cond) pass++; else { fail++; failures.push(msg); } }

const root = path.join(__dirname, '..');
const tabPath = path.join(root, CFG.tabFile);
check(fs.existsSync(tabPath), `missing ${CFG.tabFile}`);
const nodes = JSON.parse(fs.readFileSync(tabPath, 'utf8'));

// --- shape ---
check(Array.isArray(nodes), 'tab file is not a JSON array');
check(nodes.length === CFG.totalNodes, `node count ${nodes.length} != ${CFG.totalNodes}`);

const byId = new Map();
let dup = 0;
for (const n of nodes) {
  if (byId.has(n.id)) dup++;
  byId.set(n.id, n);
}
check(dup === 0, `duplicate node ids: ${dup}`);

// --- tab node ---
const tabNode = byId.get(CFG.tabId);
check(!!tabNode, 'tab node missing');
check(tabNode && tabNode.type === 'tab', 'tab node has wrong type');
check(tabNode && tabNode.label === CFG.tabLabel, `tab label "${tabNode && tabNode.label}" != "${CFG.tabLabel}"`);
const onTab = nodes.filter(n => n.z === CFG.tabId);
check(onTab.length === CFG.tabNodes, `flow nodes on tab: ${onTab.length} != ${CFG.tabNodes}`);

// --- wires stay inside the tab ---
const wireStrays = [];
for (const n of onTab) {
  for (const w of (n.wires || [])) {
    for (const target of w) {
      if (!byId.has(target)) wireStrays.push(`${n.id} -> ${target}`);
    }
  }
}
check(wireStrays.length === 0, `wire targets outside tab set: ${wireStrays.join(', ')}`);

// --- dashboard ownership ---
const uiTabs = nodes.filter(n => n.type === 'ui_tab');
check(uiTabs.length === 1 && uiTabs[0].id === CFG.ownedUiTab, 'ui_tab missing or unexpected');
const groups = nodes.filter(n => n.type === 'ui_group');
check(groups.length === CFG.ownedGroups.length, `ui_group count ${groups.length} != ${CFG.ownedGroups.length}`);
for (const g of groups) {
  check(g.tab === CFG.ownedUiTab, `ui_group ${g.id} not on owned ui_tab`);
  check(CFG.ownedGroups.includes(g.id), `unexpected ui_group ${g.id}`);
}
const groupRefs = new Set(nodes.map(n => n.group).filter(Boolean));
for (const gref of groupRefs) {
  check(CFG.ownedGroups.includes(gref), `widget group ${gref} not owned by this tab`);
}
// canvas groups (type 'group'): member references must point at nodes that
// actually exist in this tab. The v0.7.15 tab shipped 8 dead member ids
// (5 in Control, 3 in Zonneschermen) - the runtime prunes them on every load,
// so every deploy rewrote both group nodes; pruned in the v0.7.15 amend.
const canvasGroups = nodes.filter(n => n.type === 'group');
const idSet = new Set(nodes.map(n => n.id));
for (const cg of canvasGroups) {
  const dead = (cg.nodes || []).filter(id => !idSet.has(id));
  check(dead.length === 0, `canvas group ${cg.id} references non-existent node(s): ${dead.join(', ')}`);
}

// --- config node references ---
const brokerRefs = new Set(nodes.map(n => n.broker).filter(Boolean));
for (const b of brokerRefs) check(CFG.allowedBrokers.includes(b), `unexpected broker config ${b}`);
const serverRefs = new Set(nodes.map(n => n.server).filter(Boolean));
for (const s of serverRefs) check(CFG.allowedServers.includes(s), `unexpected server config ${s}`);

// --- no subflow instances ---
const subflows = nodes.filter(n => (n.type || '').startsWith('subflow'));
check(subflows.length === 0, `subflow instances present: ${subflows.map(n => n.id).join(', ')}`);

// --- link contracts ---
const linkOuts = nodes.filter(n => n.type === 'link out');
if (CFG.forbidLinkOuts) check(linkOuts.length === 0, `unexpected link outs: ${linkOuts.map(n => n.id).join(', ')}`);
const linkIns = nodes.filter(n => n.type === 'link in');
for (const req of CFG.requiredLinkIns) {
  const ln = byId.get(req.id);
  check(!!ln && ln.type === 'link in', `required link in ${req.id} missing`);
  if (ln) {
    const got = (ln.links || []).join(',');
    check(got === req.links.join(','), `link in ${req.id} links [${got}] != [${req.links.join(',')}]`);
  }
}
for (const ln of [...linkIns, ...linkOuts]) {
  for (const l of (ln.links || [])) {
    check(CFG.crossTabLinkRefs.includes(l) || byId.has(l), `link ${ln.id} references unknown node ${l}`);
  }
}

// --- updater: version sync (all four markers must agree per release) ---
const versionFile = path.join(root, 'version.json');
const repoVersion = fs.existsSync(versionFile)
  ? JSON.parse(fs.readFileSync(versionFile, 'utf8')).version : null;
check(!!repoVersion, 'version.json unreadable');
const infoMarker = ((tabNode && tabNode.info || '').match(/v(\d+\.\d+\.\d+)/) || [])[1];
check(infoMarker === repoVersion, `tab info marker "${infoMarker}" != version.json "${repoVersion}"`);
const brainNode = byId.get('somfyupd.brain');
check(!!brainNode && brainNode.type === 'function', 'somfyupd.brain missing');
const brainVersion = brainNode ? ((brainNode.func || '').match(/const VERSION = '([^']+)'/) || [])[1] : null;
check(brainVersion === repoVersion, `brain VERSION "${brainVersion}" != version.json "${repoVersion}"`);
const verfnNode = byId.get('somfyupd.verfn');
const verfnVersion = verfnNode ? ((verfnNode.func || '').match(/const VERSION = '([^']+)'/) || [])[1] : null;
check(verfnVersion === repoVersion, `verfn VERSION "${verfnVersion}" != version.json "${repoVersion}"`);
// v0.7.3: boot restores the Version field; v0.7.25 retires the status output (bridge pattern)
check(verfnNode && verfnNode.outputs === 2, 'verfn must have 2 outputs (version + status, output kept)');
check(verfnNode && JSON.stringify(verfnNode.wires) === JSON.stringify([['somfyupd.ui.version'], []]),
  'verfn must wire output 1 -> Version, output 2 unwired (v0.7.25: Update status retired)');
check(verfnNode && verfnNode.func.includes("flow.get('lastUpdate', 'file')"), 'v0.7.20: verfn must restore lastUpdate from FLOW context (node context is private per node)');
check((brainNode && brainNode.func || '').includes("flow.set('lastUpdate'"), 'v0.7.20: brain must persist lastUpdate to FLOW context on success/failure');
check((brainNode && brainNode.func || '').includes('flowRetries'), 'brain must retry the tab download once on version skew (v0.7.4, CDN cache race)');
check((brainNode && brainNode.func || '').includes("api.github.com/repos/"), 'brain must fall back to the GitHub API on skew retry (v0.7.8: raw edge ignores no-cache)');
check((brainNode && brainNode.func || '').includes("base64"), 'brain must decode the GitHub API base64 content envelope (v0.7.8)');
check((brainNode && brainNode.func || '').includes("API + 'version.json'"), 'version.json must be fetched via the GitHub API (v0.7.10: raw edges serve stale per-PoP)');
check((brainNode && brainNode.func || '').includes("'Cache-Control': 'no-cache'"),
  'brain must send Cache-Control: no-cache on GitHub fetches (v0.7.5+; v0.7.10: via APIH on the API fetches)');

// --- updater: rollback button (v0.7.25: RETIRED, kept as dead code in the brain) ---
check(!byId.has('somfyupd.btn.rollback'),
  'v0.7.25: somfyupd.btn.rollback must NOT exist (dashboard buttons retired; the FM Somfy row button drives the brain)');
check(brainNode && brainNode.func.includes("msg.payload === 'rollback'"), 'brain must keep its rollback dispatch as dead code (v0.7.25)');

// --- updater: catch node (v0.6.2: must catch THIS updater's http node) ---
const cn = byId.get('somfyupd.catch');
check(!!cn && cn.type === 'catch', 'somfyupd.catch missing or wrong type');
if (cn) {
  check(JSON.stringify(cn.scope) === JSON.stringify(['somfyupd.http']),
    `catch scope ${JSON.stringify(cn.scope)} != ["somfyupd.http"]`);
  check(JSON.stringify(cn.wires || []) === JSON.stringify([['somfyupd.brain']]), 'catch node not wired to somfyupd.brain');
}
for (const bid of ['somfyupd.btn.update', 'somfyupd.btn.rollback']) {
  check(!byId.has(bid), `v0.7.25: ${bid} must NOT exist (dashboard buttons retired)`);
}
check(!byId.has('somfyupd.ui.github'), 'v0.7.25: somfyupd.ui.github (Update status) must NOT exist');
check(brainNode.func.includes("msg.payload === 'check'"), 'brain must keep its check dispatch as dead code (v0.7.19 note)');
check(brainNode.func.includes("msg.payload === 'update'") && brainNode.func.includes("msg.payload === 'rollback'"),
  'brain must keep the update + rollback payload dispatches (FM row button contract / dead code)');
check(!byId.has('somfyupd.btn.check'),
  'v0.7.19: the Somfy check button must be gone (one shared check button, NR-Climate v0.6.10)');
check(brainNode.func.includes("msg.payload === 'check'"),
  'v0.7.19: the brain must keep its payload check dispatch (the shared clu0001 button feeds it)');

// --- updater: v2 Admin API deploy path + timeout + group order (v0.7.1) ---
const httpNode = byId.get('somfyupd.http');
check(!!httpNode && typeof httpNode.timeout === 'number' && httpNode.timeout > 0,
  'somfyupd.http must set an explicit numeric timeout (deploy-hang guard; catch is scoped to it)');
const brainFunc = brainNode ? brainNode.func : '';
check((brainFunc.match(/Node-RED-API-Version/g) || []).length >= 3,
  'brain must send Node-RED-API-Version v2 on both GET /flows and the deploy POST');
check(brainFunc.includes('{ flows: st.merged, rev: st.rev }'), 'brain deploy POST must be v2 {flows, rev}');
check(!brainFunc.includes('postBody = JSON.stringify(st.merged);'), 'brain still has the legacy plain-array deploy fallback');
check((brainFunc.match(/Node-RED-Deployment-Type/g) || []).length >= 2,
  'brain must send Node-RED-Deployment-Type: full on deploy AND rollback POSTs (v0.7.2, WPU reference)');
check(brainFunc.includes('Deploy sent'), 'brain must set a legible pre-deploy status line');
const orderSeen = {};
let orderDup = false;
for (const g of nodes.filter(n => n.type === 'ui_group')) {
  if (orderSeen[g.order] !== undefined) orderDup = true;
  orderSeen[g.order] = g.id;
}
check(!orderDup, `duplicate ui_group order on the page: ${JSON.stringify(orderSeen)}`);
// v0.7.6: observability - debug node on the shared http node + phase logs in the brain
const dbgNode = byId.get('somfyupd.debug');
check(!!dbgNode && dbgNode.type === 'debug' && dbgNode.tosidebar === true, 'somfyupd.debug missing or not to-sidebar');
check(httpNode && JSON.stringify(httpNode.wires) === JSON.stringify([['somfyupd.brain', 'somfyupd.debug']]),
  'somfyupd.http must fan out to brain + debug node');
check((brainNode && brainNode.func || '').includes('[NR-Somfy] deploy POST response'), 'brain must node.log the deploy POST response');
// v0.7.7: room switches must emit the literal room key (topicType str), else the
// router gets msg.<key> (undefined) and drops every manual toggle
const routerNode = byId.get('84a7abdf50f0331c');
const roomKeys = routerNode ? Object.keys(JSON.parse(((routerNode.func.match(/const ROOMS = (\{[^}]*\})/) || [])[1] || '{}'))) : [];
const roomSwitches = nodes.filter(n => n.type === 'ui_switch' && (n.wires || []).flat().includes('84a7abdf50f0331c'));
check(roomSwitches.length === 6, `expected 6 room switches on the router, got ${roomSwitches.length}`);
for (const sw of roomSwitches) {
  check(sw.topicType === 'str' && roomKeys.includes(sw.topic),
    `switch ${sw.label} must have topicType str + topic in ROOMS (got topicType=${sw.topicType} topic=${sw.topic})`);
}

// --- bootstrap file (v0.6.2): one-time drop-in for an old-flow instance ---
const bootPath = path.join(root, 'somfyupd-bootstrap.json');
check(fs.existsSync(bootPath), 'somfyupd-bootstrap.json missing');
if (fs.existsSync(bootPath)) {
  const bootNodes = JSON.parse(fs.readFileSync(bootPath, 'utf8'));
  check(Array.isArray(bootNodes), 'bootstrap file is not a JSON array');
  const tabUpd = nodes.filter(n => (n.id || '').startsWith('somfyupd.'));
  check(bootNodes.length === tabUpd.length,
    `bootstrap node count ${bootNodes.length} != updater set ${tabUpd.length}`);
  check(bootNodes.every(n => (n.id || '').startsWith('somfyupd.')), 'bootstrap file contains non-somfyupd nodes');
  for (const bnode of bootNodes) {
    const tnode = byId.get(bnode.id);
    check(!!tnode, `bootstrap node ${bnode.id} not in the pinned tab`);
    if (tnode) check(JSON.stringify(tnode) === JSON.stringify(bnode), `bootstrap node ${bnode.id} differs from the tab node`);
  }
  const bIds = new Set(bootNodes.map(n => n.id));
  const bootPhRe = /\$\{[^}]*\}/;
  const bootSkip = { func: 1, info: 1, template: 1, wires: 1 };
  const bootPhCount = (o) => Object.keys(o).reduce((a, k) => {
    if (bootSkip[k]) return a;
    const v = o[k];
    if (typeof v === 'string' && bootPhRe.test(v)) return a + 1;
    if (v && typeof v === 'object') return a + bootPhCount(v);
    return a;
  }, 0);
  for (const bnode of bootNodes) {
    for (const w of (bnode.wires || [])) for (const tgt of w) {
      check(bIds.has(tgt), `bootstrap wire ${bnode.id} -> ${tgt} leaves the updater set`);
    }
    if (bnode.z) check(bnode.z === CFG.tabId, `bootstrap node ${bnode.id} z != live tab id`);
    if (bnode.type === 'ui_group') check(bnode.tab === CFG.ownedUiTab, `bootstrap ui_group ${bnode.id} tab != live ui_tab`);
    check(bootPhCount(bnode) === 0, `bootstrap node ${bnode.id} ships a field placeholder`);
  }
}

// --- repo hygiene ---
check(fs.existsSync(path.join(root, 'README.md')), 'README.md missing');
check(fs.existsSync(path.join(root, 'CHANGELOG.md')), 'CHANGELOG.md missing');
check(fs.existsSync(versionFile), 'version.json missing');
if (repoVersion) {
  check(/^\d+\.\d+\.\d+(-[A-Za-z0-9.]+)?$/.test(repoVersion), `version "${repoVersion}" is not semver`);
}

// --- updater fixtures: exercise the REAL carry-over code from the brain ---
function extractBlock(func, tag) {
  const re = new RegExp('// \\[' + tag + ':begin\\]([\\s\\S]*?)// \\[' + tag + ':end\\]');
  const m = (func || '').match(re);
  check(!!m, `missing [${tag}] block in somfyupd.brain`);
  return m ? m[1] : '';
}
const coApi = (() => {
  try {
    const code = extractBlock(brainNode && brainNode.func, 'carryOver');
    return new Function(code + '\nreturn { carryOverNode: carryOverNode, carryOverTab: carryOverTab, deadSweep: deadSweep };')();
  } catch (e) { failures.push('carryOver block does not eval: ' + e.message); fail++; return null; }
})();
const palApi = (() => {
  try {
    const code = extractBlock(brainNode && brainNode.func, 'paletteCheck');
    return new Function(code + '\nreturn { paletteCheck: paletteCheck };')();
  } catch (e) { failures.push('paletteCheck block does not eval: ' + e.message); fail++; return null; }
})();

// v0.7.13: the REAL owned() from the brain, incl. the clu-prefix exemption
const ownedApi = (() => {
  try {
    const code = extractBlock(brainNode && brainNode.func, 'owned');
    return new Function('TAB_ID', 'UI_TAB', code + '\nreturn owned;')(CFG.tabId, CFG.ownedUiTab);
  } catch (e) { failures.push('owned block does not eval: ' + e.message); fail++; return null; }
})();
if (ownedApi) {
  check(ownedApi({ id: 'clu0066', type: 'ui_group', name: 'Climate update', tab: CFG.ownedUiTab, order: 7, width: 6 }) === false,
    'owned(): a clu-prefixed foreign ui_group on this page must NOT be owned (v0.7.13 Climate-update-group contract)');
  check(ownedApi(byId.get('somfyupd.grp.update')) === true, 'owned(): somfyupd.grp.update must stay owned');
  check(ownedApi({ id: 'whatever', z: CFG.tabId }) === true, 'owned(): nodes on the tab (z) must stay owned');
  check(ownedApi({ id: CFG.tabId }) === true && ownedApi({ id: CFG.ownedUiTab }) === true,
    'owned(): tab + ui_tab ids must stay owned');
}

// mirror of the brain's owned() incl. the v0.7.13 clu-prefix exemption:
// foreign kit nodes (Climate updater, clu0066 ui_group on this page) are never owned
const own = (n) => (n && typeof n.id === 'string' && n.id.indexOf('clu') === 0) ? false :
  n.id === CFG.tabId || n.id === CFG.ownedUiTab ||
  n.z === CFG.tabId || (n.type === 'ui_group' && n.tab === CFG.ownedUiTab);
const PH = /\$\{[^}]*\}/;
const SKIP = { func: 1, info: 1, template: 1 };
function countPlaceholders(o) {
  let c = 0;
  for (const k of Object.keys(o)) {
    if (SKIP[k]) continue;
    const v = o[k];
    if (typeof v === 'string' && PH.test(v)) c++;
    else if (v && typeof v === 'object') c += countPlaceholders(v);
  }
  return c;
}
function anyPlaceholder(o) {
  for (const k of Object.keys(o)) {
    if (SKIP[k]) continue;
    const v = o[k];
    if (typeof v === 'string' && PH.test(v)) return k;
    if (v && typeof v === 'object') { const r = anyPlaceholder(v); if (r) return k + '.' + r; }
  }
  return null;
}

if (coApi) {
  const repoPhCount = nodes.reduce((a, n) => a + countPlaceholders(n), 0);
  check(repoPhCount > 0, 'fixture expects the repo tab to ship placeholders');

  // Fixture 1 - THE BOOTSTRAP: live instance = real values, no updater nodes yet.
  const live = JSON.parse(JSON.stringify(nodes))
    .filter(n => !(n.id || '').startsWith('somfyupd.'))     // live baseline has no updater
    .map(n => { const c = JSON.parse(JSON.stringify(n));
      (function fill(o) { for (const k of Object.keys(o)) { const v = o[k];
        if (typeof v === 'string' && PH.test(v)) o[k] = v.replace(/\$\{([^}]*)\}/g, function (mm, nn) { return 'REAL_' + nn; });
        else if (v && typeof v === 'object') fill(v); } })(c); return c; });
  const livePh = live.reduce((a, n) => a + countPlaceholders(n), 0);
  check(livePh === 0, 'fixture: live tab still contains placeholders after fill');
  // v0.7.13: a foreign kit group (Climate's clu0066) lives on this page; the
  // carry-over report must never list it as dropped (proves the exemption)
  live.push({ id: 'clu0066', type: 'ui_group', name: 'Climate update', tab: CFG.ownedUiTab, order: 7, width: 6 });

  const downloaded = JSON.parse(JSON.stringify(nodes));
  const report = coApi.carryOverTab(downloaded, live, own);
  check(report.carried === repoPhCount,
    `bootstrap carry-over: carried ${report.carried} != ${repoPhCount} placeholders in the repo tab`);
  check(report.unfilled.length === 0,
    `bootstrap carry-over: unexpected unfilled: ${report.unfilled.map(u => u.id + ':' + u.fields.join(',')).join('; ')}`);
  check(report.dropped.length === 0,
    `bootstrap carry-over: unexpected dropped: ${report.dropped.join(', ')}`);
  const leftover = [];
  for (const n of downloaded) { const r = anyPlaceholder(n); if (r) leftover.push(n.id + '.' + r); }
  check(leftover.length === 0, `bootstrap carry-over: placeholders survived: ${leftover.join(', ')}`);
  const urlNode = downloaded.find(n => n.name === 'Get Zonnescherm State');
  check(!!urlNode, 'fixture: Get Zonnescherm State node not found');
  check(urlNode && /REAL_TAHOMA_HOST/.test(urlNode.url || ''), 'carry-over did not restore the Tahoma host url');
  check(urlNode && /REAL_TAHOMA_DEVICE_COVER_OID/.test(urlNode.url || ''), 'carry-over did not restore the Tahoma cover OID');

  // v0.6.1: field-derived values must also fill placeholders inside repo func code
  const funcLeft = [];
  for (const n of downloaded) {
    if (typeof n.func === 'string' && !(n.id || '').startsWith('somfyupd.') && PH.test(n.func)) funcLeft.push(n.id);
  }
  check(funcLeft.length === 0, `bootstrap carry-over: func placeholders survived: ${funcLeft.join(', ')}`);
  const syncNode = downloaded.find(n => n.id === '337c6178de1af2a1');
  check(!!syncNode, 'fixture: Sync cover state node not found');
  check(syncNode && /REAL_HA_COVER_SUNEA/.test(syncNode.func), 'carry-over did not fill HA_COVER_SUNEA into the Sync node func');
  check(syncNode && syncNode.func.indexOf('${HA_COVER_') === -1, 'Sync node func still contains HA_COVER placeholders');
  check(report.funcFilled === 8, `bootstrap carry-over: expected 8 func placeholder fills, got ${report.funcFilled}`);

  // Fixture 2 - a NEW node shipping a placeholder with no local counterpart:
  // stays a placeholder and is reported unfilled (never silently empty).
  const live2 = JSON.parse(JSON.stringify(live));
  const down2 = JSON.parse(JSON.stringify(nodes));
  const extra = { id: 'fixture.new.node', type: 'http request', z: CFG.tabId, name: 'Fixture new',
                  url: 'https://${TAHOMA_HOST}:8443/new', wires: [] };
  down2.push(extra);
  const r2 = coApi.carryOverTab(down2, live2, own);
  check(r2.unfilled.length === 1 && r2.unfilled[0].id === 'fixture.new.node',
    `new-node fixture: expected exactly fixture.new.node unfilled, got ${JSON.stringify(r2.unfilled)}`);
  check(PH.test(extra.url), 'new-node fixture: placeholder must survive untouched');

  // Fixture 3 - local value is itself a placeholder: reported, not carried.
  const live3 = [{ id: 'fixture.ph.node', type: 'http request', z: CFG.tabId, name: 'Fixture ph',
                   url: 'https://${STILL_A_PLACEHOLDER}:8443/', wires: [] }];
  const down3 = [{ id: 'fixture.ph.node', type: 'http request', z: CFG.tabId, name: 'Fixture ph',
                   url: 'https://${TAHOMA_HOST}:8443/', wires: [] }];
  const r3 = coApi.carryOverTab(down3, live3, own);
  check(r3.carried === 0, 'placeholder-local fixture: nothing should be carried');
  check(r3.unfilled.length === 1 && r3.unfilled[0].id === 'fixture.ph.node',
    `placeholder-local fixture: expected unfilled report, got ${JSON.stringify(r3.unfilled)}`);

  // Fixture 4 - local-only owned node is dropped by the replace-all merge: reported.
  const live4 = JSON.parse(JSON.stringify(live));
  live4.push({ id: 'fixture.local.only', type: 'debug', z: CFG.tabId, name: 'Local drift', wires: [] });
  const r4 = coApi.carryOverTab(JSON.parse(JSON.stringify(nodes)), live4, own);
  check(r4.dropped.includes('Local drift'),
    `dropped-node fixture: expected "Local drift" in dropped, got ${JSON.stringify(r4.dropped)}`);

  // Fixture 5 - nested values (inject props[].v) are carried too.
  const live5 = [{ id: 'fixture.nested', type: 'inject', z: CFG.tabId, name: 'Nested',
                   props: [{ p: 'payload', v: 'cover.real_entity', vt: 'str' }], wires: [] }];
  const down5 = [{ id: 'fixture.nested', type: 'inject', z: CFG.tabId, name: 'Nested',
                   props: [{ p: 'payload', v: '${HA_COVER_SUNEA}', vt: 'str' }], wires: [] }];
  const r5 = coApi.carryOverTab(down5, live5, own);
  check(r5.carried === 1 && down5[0].props[0].v === 'cover.real_entity',
    `nested fixture: props[].v not carried (carried=${r5.carried})`);

  // Fixture 6 - code fields are never carried: the repo func always wins
  // (the brain's own ${} regex must not trigger carry-over or unfilled reports).
  const live6 = [{ id: 'fixture.code', type: 'function', z: CFG.tabId, name: 'Code',
                   func: "const local = 'still ${SOME_PATTERN} here';", wires: [] }];
  const down6 = [{ id: 'fixture.code', type: 'function', z: CFG.tabId, name: 'Code',
                   func: "const repo = /\\$\\{[^}]*\\}/;", wires: [] }];
  const r6 = coApi.carryOverTab(down6, live6, own);
  check(r6.carried === 0, 'code fixture: func fields must never be carried');
  check(down6[0].func.indexOf('repo') !== -1, 'code fixture: repo func must win over local func');

  // Fixture 7 (v0.6.1) - values carried from fields are substituted into repo func code.
  const live7 = [{ id: 'fx7.svc', type: 'api-call-service', z: CFG.tabId, name: 'Svc',
                   entityId: ['cover.real_sunea'], wires: [] },
                 { id: 'fx7.fn', type: 'function', z: CFG.tabId, name: 'Fn',
                   func: 'return msg.entity_id === "cover.real_sunea" ? 1 : 0;', wires: [] }];
  const down7 = [{ id: 'fx7.svc', type: 'api-call-service', z: CFG.tabId, name: 'Svc',
                   entityId: ['${HA_COVER_SUNEA}'], wires: [] },
                 { id: 'fx7.fn', type: 'function', z: CFG.tabId, name: 'Fn',
                   func: 'return msg.entity_id === "${HA_COVER_SUNEA}" ? 1 : 0;', wires: [] }];
  const r7 = coApi.carryOverTab(down7, live7, own);
  check(r7.carried === 1, `func fixture: expected 1 field carry, got ${r7.carried}`);
  check(r7.funcFilled === 1, `func fixture: expected 1 func fill, got ${r7.funcFilled}`);
  check(down7[1].func.indexOf('cover.real_sunea') !== -1 && down7[1].func.indexOf('${HA_COVER_SUNEA}') === -1,
    'func fixture: func not substituted from the carried field value');
  check(r7.unfilled.length === 0, `func fixture: no unfilled expected, got ${JSON.stringify(r7.unfilled)}`);

  // Fixture 8 (v0.6.1) - one placeholder name filled with two DIFFERENT local
  // values: each field keeps its own value, but the func is never guessed and
  // the surviving placeholder is reported unfilled.
  const live8 = [{ id: 'fx8.a', type: 'http request', z: CFG.tabId, name: 'A', url: 'https://one.local/', wires: [] },
                 { id: 'fx8.b', type: 'http request', z: CFG.tabId, name: 'B', url: 'https://two.local/', wires: [] }];
  const down8 = [{ id: 'fx8.a', type: 'http request', z: CFG.tabId, name: 'A', url: '${PH_CONFLICT}', wires: [] },
                 { id: 'fx8.b', type: 'http request', z: CFG.tabId, name: 'B', url: '${PH_CONFLICT}', wires: [] },
                 { id: 'fx8.fn', type: 'function', z: CFG.tabId, name: 'C', func: 'return "${PH_CONFLICT}";', wires: [] }];
  const r8 = coApi.carryOverTab(down8, live8, own);
  check(r8.carried === 2, 'conflict fixture: both fields must still carry their own values');
  check(r8.funcFilled === 0, 'conflict fixture: conflicted name must not be substituted into func');
  check(down8[2].func.indexOf('${PH_CONFLICT}') !== -1, 'conflict fixture: func placeholder must survive');
  check(r8.unfilled.some(u => u.id === 'fx8.fn'), 'conflict fixture: func placeholder must be reported unfilled');

  // Fixture 9 (v0.6.1) - func placeholder with no field counterpart: reported unfilled.
  const live9 = [{ id: 'fx9.fn', type: 'function', z: CFG.tabId, name: 'Orphan local', func: 'return 1;', wires: [] }];
  const down9 = [{ id: 'fx9.fn', type: 'function', z: CFG.tabId, name: 'Orphan', func: 'return "${ORPHAN_PH}";', wires: [] }];
  const r9 = coApi.carryOverTab(down9, live9, own);
  check(r9.carried === 0 && r9.funcFilled === 0, 'orphan fixture: nothing should be carried or filled');
  check(r9.unfilled.length === 1 && r9.unfilled[0].id === 'fx9.fn',
    `orphan fixture: expected fx9.fn reported unfilled, got ${JSON.stringify(r9.unfilled)}`);
}

if (palApi) {
  // Realistic GET /nodes fixture for the live Synology palette (core + DB1
  // dashboard + HA websocket). 'tab' and 'group' are editor constructs and are
  // never in the palette - paletteCheck must exempt them.
  const pal = [
    { types: ['inject', 'function', 'change', 'debug', 'catch', 'http request', 'json', 'smooth',
              'mqtt in', 'mqtt out', 'link in', 'comment', 'delay', 'trigger', 'switch'] },
    { types: ['ui_tab', 'ui_group', 'ui_spacer', 'ui_numeric', 'ui_text', 'ui_chart', 'ui_switch',
              'ui_button', 'ui_toast'] },
    { types: ['ha-get-entities', 'server-state-changed', 'api-call-service', 'api-current-state'] },
  ];
  const missing = palApi.paletteCheck(nodes, pal);
  check(missing.length === 0, `palette fixture: unexpected missing types: ${missing.join(', ')}`);
  const missingNoHa = palApi.paletteCheck(nodes, pal.slice(0, 2));
  check(missingNoHa.length === 10,
    `palette fixture: expected 10 missing HA node instances, got ${missingNoHa.length}`);
  check(missingNoHa.every(m => /^(ha-get-entities|server-state-changed|api-call-service|api-current-state) /.test(m)),
    'palette fixture: missing list should only contain the 4 HA types (per node instance)');
  // module-with-nodes shape (defensive alternative GET /nodes response)
  const palModules = [{ nodes: [{ types: ['inject'] }, { types: ['function'] }] }];
  const mm = palApi.paletteCheck([{ id: 'x', type: 'inject', wires: [] }, { id: 'y', type: 'function', wires: [] },
                                  { id: 't', type: 'tab' }, { id: 'g', type: 'group' }], palModules);
  check(mm.length === 0, `palette fixture (module shape): unexpected missing: ${mm.join(', ')}`);
}

// --- updater E2E simulation: run the REAL brain through all phases ---
// Simulates the bootstrap scenario against fixtures: live instance = the repo
// tab with real values filled in (no updater nodes), repo = this file.
// Exercises phase wiring, state, headers, request bodies and messages - the
// same code path [Update from GitHub] takes on a real instance.
(function brainSimulation() {
  const store = {};
  const flowStore = {};
  const ctx = { get: (k) => store[k], set: (k, v) => { store[k] = v; } };
  const flowMock = { get: (k) => flowStore[k], set: (k, v) => { flowStore[k] = v; } };
  const envMock = { get: () => undefined };
  let brainFn;
  try {
    brainFn = new Function('context', 'flow', 'env', 'msg', 'node', brainNode.func + '\n');
  } catch (e) {
    check(false, 'brain does not parse as a function body: ' + e.message);
    return;
  }
  const nodeMock = { log: () => {}, status: () => {}, warn: () => {}, error: () => {} };
  const run = (m) => brainFn(ctx, flowMock, envMock, m, nodeMock);

  const live = JSON.parse(JSON.stringify(nodes))
    .filter(n => !(n.id || '').startsWith('somfyupd.'))
    .map(n => { const c = JSON.parse(JSON.stringify(n));
      (function fill(o) { for (const k of Object.keys(o)) { const v = o[k];
        if (typeof v === 'string' && PH.test(v)) o[k] = v.replace(/\$\{([^}]*)\}/g, function (mm, nn) { return 'REAL_' + nn; });
        else if (v && typeof v === 'object') fill(v); } })(c); return c; });

  // press [Update from GitHub] while already on the repo version (bootstrap):
  // must NOT be gated on "newer available"
  let r = run({ payload: 'update' });
  check(Array.isArray(r) && r[0] && r[0].url.indexOf('version.json') !== -1,
    'sim: update button should fetch version.json');
  check(r[0] && r[0].headers && r[0].headers['Cache-Control'] === 'no-cache',
    'sim: version.json fetch must carry Cache-Control: no-cache (v0.7.5)');

  r = run({ somfyPhase: 'ver', statusCode: 200, payload: { version: repoVersion } });
  check(Array.isArray(r) && r[0] && r[0].somfyPhase === 'flow',
    'sim: equal version must still proceed to download (bootstrap rule)');

  r = run({ somfyPhase: 'flow', statusCode: 200, payload: JSON.parse(JSON.stringify(nodes)) });
  check(Array.isArray(r) && r[0] && r[0].somfyPhase === 'adminflows',
    'sim: tab download + validation should proceed to GET /flows');
  check(r[0] && r[0].headers && r[0].headers['Node-RED-API-Version'] === 'v2',
    'sim: GET /flows must request Node-RED-API-Version v2 (so the response carries rev)');

  r = run({ somfyPhase: 'adminflows', statusCode: 200, payload: live });
  check(Array.isArray(r) && r[1] && String(r[1].payload).indexOf('legacy') !== -1,
    'sim: legacy plain-array /flows response must be refused, nothing changed');
  r = run({ somfyPhase: 'adminflows', statusCode: 200, payload: { flows: live, rev: 'sim-rev-1' } });
  check(Array.isArray(r) && r[0] && r[0].somfyPhase === 'nodes',
    'sim: v2 merge should proceed to palette pre-flight');

  const stNow = ctx.get('st') || {};
  check(stNow.report && stNow.report.carried === repoPhCountSim(),
    'sim: brain state should carry all placeholders');
  check(stNow.snapshot && Array.isArray(stNow.snapshot.flows) && stNow.snapshot.flows === live,
    'sim: pre-update snapshot not kept');
  check(stNow.snapshot && stNow.snapshot.rev === 'sim-rev-1' && stNow.rev === 'sim-rev-1',
    'sim: rev from v2 GET /flows must be kept in state + snapshot');
  check(stNow.merged && stNow.merged.length === live.length - live.filter(own).length + nodes.length,
    'sim: merged flow size wrong');

  const pal = [
    { types: ['inject', 'function', 'change', 'debug', 'catch', 'http request', 'json', 'smooth',
              'mqtt in', 'mqtt out', 'link in', 'comment', 'delay', 'trigger', 'switch'] },
    { types: ['ui_tab', 'ui_group', 'ui_spacer', 'ui_numeric', 'ui_text', 'ui_chart', 'ui_switch',
              'ui_button', 'ui_toast'] },
    { types: ['ha-get-entities', 'server-state-changed', 'api-call-service', 'api-current-state'] },
  ];
  r = run({ somfyPhase: 'nodes', statusCode: 200, payload: pal });
  check(Array.isArray(r) && r[0] && r[0].somfyPhase === 'deploy' && r[0].method === 'POST',
    'sim: palette OK should produce the deploy POST');
  check(flowStore.lastUpdate && String(flowStore.lastUpdate.status).indexOf('deploying ' + repoVersion) === 0,
    'sim: the deploy POST must be preceded by a deploying marker in lastUpdate (v0.7.15 boot self-heal; v0.7.20 flow scope)');
  // v0.7.20 cross-node regression (the live v0.7.3-v0.7.19 bug): node context
  // is private PER NODE, so verfn boots with its own EMPTY node context and
  // must find the brain-written marker through the shared FLOW context store.
  const verfnBootFn = new Function('context', 'flow', 'env', 'msg', 'node', verfnNode.func + '\n');
  const vb = verfnBootFn({ get: () => undefined, set: () => {} }, flowMock, { get: () => undefined }, {}, { log: () => {} });
  check(Array.isArray(vb) && String(vb[1].payload).indexOf(repoVersion) !== -1 &&
        String(vb[1].payload).indexOf('verified at boot') !== -1,
    'sim: verfn must heal the brain-written deploying marker via FLOW context, booting with an empty node context (v0.7.20)');
  let depBody = null;
  try { depBody = JSON.parse(r[0].payload); } catch (e) {}
  check(depBody && !Array.isArray(depBody) && Array.isArray(depBody.flows) && depBody.rev === 'sim-rev-1',
    'sim: deploy body must be v2 {flows, rev}');
  check(r[0].headers && r[0].headers['Node-RED-API-Version'] === 'v2',
    'sim: deploy POST must carry Node-RED-API-Version v2 header');
  check(r[0].headers && r[0].headers['Node-RED-Deployment-Type'] === 'full',
    'sim: deploy POST must carry Node-RED-Deployment-Type full (v0.7.2)');
  check(String((r[2] || {}).payload).indexOf('Deploy sent') !== -1,
    'sim: pre-deploy status line should read Deploy sent...');
  const deployed = depBody ? depBody.flows : [];
  const depTah = deployed.find(n => n.name === 'Get Zonnescherm State');
  check(depTah && /REAL_TAHOMA_HOST/.test(depTah.url || '') && /REAL_TAHOMA_DEVICE_COVER_OID/.test(depTah.url || ''),
    'sim: deployed Tahoma url must carry the instance value, not the placeholder');
  const depPh = deployed.filter(own).reduce((a, n) => a + countPlaceholders(n), 0);
  check(depPh === 0, `sim: deployed tab still contains ${depPh} placeholder(s)`);
  // v0.6.1: func placeholders must be filled with the instance values in the
  // deploy, while the updater's own code deploys untouched.
  const depSync = deployed.find(n => n.id === '337c6178de1af2a1');
  check(depSync && /REAL_HA_COVER_SUNEA/.test(depSync.func) && depSync.func.indexOf('${HA_COVER_') === -1,
    'sim: deployed Sync node func must carry the instance entity ids, not placeholders');
  const depBrain = deployed.find(n => n.id === 'somfyupd.brain');
  check(depBrain && depBrain.func.indexOf('CO_RE') !== -1 && depBrain.func.indexOf('REAL_HA_COVER') === -1,
    'sim: updater brain must deploy its own code untouched (no substitution on updater nodes)');
  check(stNow.report.funcFilled === 8, `sim: expected 8 func fills in the report, got ${stNow.report.funcFilled}`);
  check(deployed.some(n => n.id === 'somfyupd.brain') && !deployed.some(n => n.id === 'somfyupd.btn.rollback'),
    'sim: deployed tab must include the updater brain without the retired rollback button (v0.7.25)');

  r = run({ somfyPhase: 'deploy', statusCode: 200 });
  check(Array.isArray(r) && r[1] && r[1].payload.indexOf('kept') !== -1,
    'sim: success toast should report carried values');
  check(flowStore.lastUpdate && String(flowStore.lastUpdate.status).indexOf('ok') !== -1,
    'sim: deploy success must persist lastUpdate in FLOW context (survives restart, unlike the toast; v0.7.20)');
  check(String((r[2] || {}).payload).indexOf(String(stNow.report.carried)) !== -1,
    'sim: status field should mention the carried count');

  // rollback: re-reads the CURRENT flows first (fresh rev), then re-deploys the
  // snapshot byte-identically (v0.7.12)
  r = run({ payload: 'rollback' });
  check(Array.isArray(r) && r[0] && r[0].method === 'GET' && r[0].somfyPhase === 'rbflows',
    'sim: rollback must first GET /flows for a fresh rev (v0.7.12, bridge pattern)');
  check(String((r[2] || {}).payload).indexOf('Rolling back') !== -1, 'sim: rollback button status wrong');
  r = run({ somfyPhase: 'rbflows', statusCode: 200, payload: { flows: [], rev: 'sim-rev-2' } });
  check(Array.isArray(r) && r[0] && r[0].method === 'POST', 'sim: rbflows should POST the snapshot');
  check(flowStore.lastUpdate && String(flowStore.lastUpdate.status).indexOf('deploying rollback') === 0,
    'sim: the rollback POST must be preceded by a deploying marker in FLOW context (v0.7.15; v0.7.20 flow scope)');
  let rolledBody = null;
  try { rolledBody = JSON.parse(r[0].payload); } catch (e) {}
  check(r[0].headers && r[0].headers['Node-RED-API-Version'] === 'v2' && r[0].headers['Node-RED-Deployment-Type'] === 'full' &&
        rolledBody && Array.isArray(rolledBody.flows) && rolledBody.rev === 'sim-rev-2',
    'sim: rollback POST must be v2 {flows, rev} with a FRESH rev and Deployment-Type full');
  const rolled = rolledBody ? rolledBody.flows : [];
  check(Array.isArray(rolled) && rolled.length === live.length &&
        !rolled.some(n => (n.id || '').startsWith('somfyupd.')),
    'sim: rollback body should be the pre-update snapshot');
  r = run({ somfyPhase: 'deploy', statusCode: 200 });
  check(String((r[1] || {}).payload).indexOf('Rollback') !== -1, 'sim: rollback deploy toast wrong');
  // rollback 409 (near-impossible with the fresh rev): dedicated sentence on both surfaces
  run({ payload: 'rollback' });
  run({ somfyPhase: 'rbflows', statusCode: 200, payload: { flows: [], rev: 'sim-rev-3' } });
  r = run({ somfyPhase: 'deploy', statusCode: 409 });
  check(String((r[1] || {}).payload).indexOf('Rollback failed') !== -1 &&
        String((r[2] || {}).payload).indexOf('Rollback failed') !== -1,
    'sim: rollback 409 must have a dedicated sentence on both surfaces (v0.7.12)');


  // refusal path: unknown palette type blocks the deploy, nothing changes
  store.st = { pending: 'update', latest: { version: repoVersion, url: 'x' }, newFlow: JSON.parse(JSON.stringify(nodes)), merged: JSON.parse(JSON.stringify(nodes)) };
  store.st.newFlow = JSON.parse(JSON.stringify(nodes));
  r = run({ somfyPhase: 'nodes', statusCode: 200, payload: [{ types: ['inject'] }] });
  check(Array.isArray(r) && r[1] && String(r[1].payload).indexOf('refused') !== -1,
    'sim: missing palette types must refuse');
})();

function repoPhCountSim() { return nodes.reduce((a, n) => a + countPlaceholders(n), 0); }

// --- v0.7.14: "Zonwering & Klimaat" dashboard redesign (full re-layout of the shared page) ---
// The pre-0.7.14 page shipped every settings widget at width 0 (full group width),
// so DB1 stacked 11 sliders into one tall Input column, the Somfy Update group sat
// in the middle of the page (order 3) and Current State was 9 full-width text rows.
// Redesign: page renamed, Input split by concern (Zon / Wind & Ventilatie), master
// switch joins the room toggles in Control, everything sized to pack 3 per row,
// update groups at the bottom (Somfy order 6, Climate's clu0066 order 7 side by side).
// v0.7.15 responsive revert (live-found: DB1 renders an explicit widget width as
// FIXED pixel units, so the v0.7.14 width-4 packing made every settings widget a
// cramped 192px box on phones; width 0 = auto = fill the group, which adapts).
// The group split / orders / page rename stay; the three settings groups become
// 6-unit columns so the desktop packs them side by side, Current State stays 12.
(function v0714() {
  const g = byId.get('21daaeaaf5421973');
  check(!!g && g.name === 'Zonwering & Klimaat', 'ui_tab must be renamed "Zonwering & Klimaat" (v0.7.14)');
  const groups = nodes.filter(n => n.type === 'ui_group');
  const expect = [
    ['11b8876a7b7e5539', 'Zon', 1, '6'],
    ['somfy.grp.windvent', 'Wind & Ventilatie', 2, '6'],
    ['a2e65bc36447190d', 'Control', 3, '6'],
    ['cdd6bc3a70d5012e', 'Current State', 4, '12'],
    ['85e909c93386b7a6', 'Chart', 5, '28'],
    ['somfyupd.grp.update', 'Somfy status', 6, 6],
  ];
  check(groups.length === expect.length, 'v0.7.14: group count ' + groups.length + ' != ' + expect.length);
  for (const [id, name, order, width] of expect) {
    const gr = byId.get(id);
    check(!!gr && gr.name === name && gr.order === order && String(gr.width) === String(width),
      'v0.7.14 group ' + id + ' must be "' + name + '" order ' + order + ' width ' + width);
  }
  const inGroup = (gid) => nodes.filter(n => n.group === gid);
  // Zon: exactly the 6 sun-threshold sliders, packed 3 per row
  const zon = inGroup('11b8876a7b7e5539').sort((a, b) => a.order - b.order);
  check(zon.length === 6 && zon.every(n => n.type === 'ui_numeric' && n.width === 0) &&
        zon.every((n, i) => n.order === i + 1),
    'Zon group: 6 numerics at width 0 (auto, fills the group; v0.7.15 responsive revert), orders 1-6 (Lux Down/Up + 4 Switchtemps)');
  // Wind & Ventilatie: wind alarm thresholds + WTW humidity delta
  const wv = inGroup('somfy.grp.windvent');
  check(wv.length === 3 && wv.every(n => n.type === 'ui_numeric' && n.width === 0) &&
        wv.map(n => n.label).join('|') === 'Wind Woonkamer|Wind Zipscreens|Humidity Delta',
    'Wind & Ventilatie group: the 3 live wind/ventilation thresholds at width 0 (v0.7.15 responsive revert; v0.7.26 retires MIN_DAAL)');
  // Control: master switch first, then the 6 room toggles
  const ctl = inGroup('a2e65bc36447190d').sort((a, b) => a.order - b.order);
  check(ctl.length === 7 && ctl.every(n => n.type === 'ui_switch' && n.width === 0) &&
        ctl[0].label === 'Sturing Aan/uit' && ctl[0].order === 1 &&
        ctl.every((n, i) => n.order === i + 1),
    'Control group: Sturing Aan/uit first + 6 room toggles, all width 0 (v0.7.15 responsive revert)');
  // Current State: texts at width 0 (full group rows), spacer gone
  const cs = inGroup('cdd6bc3a70d5012e');
  check(!byId.get('2fba24c380b607bd'), 'v0.7.14: the Current State spacer must be gone');
  check(cs.length === 6 && cs.every(n => n.type === 'ui_text' && n.width === 0),
    'Current State: Somfy texts at width 0 (auto; v0.7.15 responsive revert)');
  check(nodes.every(n => n.type !== 'ui_spacer'), 'v0.7.14: no ui_spacer left on this tab');
})();

// --- v0.7.15: update-group button order + deploy-restart status self-heal ---
// Live-found after the 0.7.14 rollout: (a) the Update group's widget orders
// collided (Version o1 vs Check o1), and now that both update groups sit
// side by side the Somfy layout no longer matched Climate's; (b) a successful
// deploy restarts the flows before the brain can persist the outcome, so the
// Update status kept showing the last RECORDED outcome ("no self-update
// recorded" / the previous failure) forever while the Version widget showed
// the new version. Fix: brain writes a 'deploying <version>' marker to file
// context BEFORE the deploy POST (update + rollback), verfn turns that marker
// into a verdict at boot (target == running version -> ok).
(function v0715() {
  // update-group widgets after the v0.7.25 retirement: only the Version text remains
  // (buttons + status retired bridge-style; the FM Somfy row button drives the brain)
  const upd = nodes.filter(n => n.group === 'somfyupd.grp.update');
  const updExpect = { 'somfyupd.ui.version': 1 };
  check(upd.length === 1, `v0.7.25: Somfy status group must hold exactly 1 widget (Version only), got ${upd.length}`);
  for (const [id, o] of Object.entries(updExpect)) {
    check(!!byId.get(id) && byId.get(id).order === o,
      `v0.7.15: ${id} must sit at order ${o} (same sequence as Climate's clu0066 widgets)`);
  }
  // in-flight markers BEFORE both deploy POSTs
  const bf = brainNode.func;
  check(bf.indexOf("'deploying ' + st.latest.version") !== -1 &&
        bf.indexOf("'deploying ' + st.latest.version") < bf.indexOf('const postBody = JSON.stringify({ flows: st.merged, rev: st.rev });'),
    'v0.7.15: brain must write the deploying marker to file context BEFORE the update deploy POST');
  check(bf.indexOf("'deploying rollback'") !== -1 &&
        bf.indexOf("'deploying rollback'") < bf.indexOf("JSON.stringify({ flows: st.snapshot.flows, rev: rev })"),
    'v0.7.15: brain must write the deploying marker BEFORE the rollback deploy POST');
  check(bf.indexOf("flow.set('lastUpdate', { status: 'failed: rev conflict'") !== -1,
    'v0.7.15: brain must persist the update 409 outcome (no restart happens on 409, so it can)');
  check((verfnNode.func || '').indexOf("last.status.indexOf('deploying ') === 0") !== -1 &&
        verfnNode.func.indexOf('did NOT complete') !== -1,
    'v0.7.15: verfn boot must turn a deploying marker into a verdict (match / rollback / incomplete)');

  // functional verfn self-heal sim (file-context mock, no restart involved)
  const store = {};   // v0.7.20: shared FLOW-context store (the markers cross nodes)
  const ctx2 = { get: () => undefined, set: () => {} };  // verfn's own node context: empty, as on a real instance
  const flow2 = { get: (k) => store[k], set: (k, v) => { store[k] = v; } };
  let verfnFn;
  try { verfnFn = new Function('context', 'flow', 'env', 'msg', 'node', verfnNode.func + '\n'); }
  catch (e) { check(false, 'verfn does not parse: ' + e.message); return; }
  const boot = () => verfnFn(ctx2, flow2, { get: () => undefined }, {}, { log: () => {} });
  store.lastUpdate = { status: 'deploying ' + repoVersion, at: '2026-12-10T12:00:00.000Z' };
  let rv = boot();
  check(Array.isArray(rv) && String(rv[1].payload).indexOf(repoVersion) !== -1 &&
        String(rv[1].payload).indexOf('verified at boot') !== -1,
    'verfn sim: a deploying marker matching the running version must heal to an ok verdict (v0.7.15)');
  check(Array.isArray(rv) && rv[0].payload === 'Running Somfy version ' + repoVersion + '.',
    'v0.7.16: verfn output 1 must read "Running Somfy version <version>" (names what it updates, like Climate does)');
  check((verfnNode.func || '').indexOf('Running tab version') === -1,
    'v0.7.16: the generic "Running tab version" string must be gone');
  check(store.lastUpdate && String(store.lastUpdate.status).indexOf('ok') === 0,
    'verfn sim: the healed verdict must be persisted to the file store (v0.7.15)');
  store.lastUpdate = { status: 'deploying 9.9.9', at: '2026-12-10T12:00:00.000Z' };
  rv = boot();
  check(String(rv[1].payload).indexOf('did NOT complete') !== -1,
    'verfn sim: a deploying marker naming another version must be flagged incomplete (v0.7.15)');
  store.lastUpdate = { status: 'deploying rollback', at: '2026-12-10T12:00:00.000Z' };
  rv = boot();
  check(String(rv[1].payload).indexOf('Rolled back') !== -1,
    'verfn sim: the rollback marker must heal to a rolled-back verdict (v0.7.15)');
  store.lastUpdate = { status: 'ok: running 0.7.14 (2 value(s) kept)', at: 'x' };
  rv = boot();
  check(String(rv[1].payload).indexOf('ok: running') !== -1 && String(rv[1].payload).indexOf('deploying') === -1,
    'verfn sim: a plain recorded outcome must still restore as-is (v0.7.15)');
})();

// --- v0.7.20: lastUpdate lives in FLOW context, not node context ---
// Live-found 10 Dec (via the flow-manager context investigation + Climate's
// live-proven flow.get/set pattern): Node-RED node context is private PER
// NODE. somfyupd.brain wrote every marker to its own node context and
// somfyupd.verfn read its own, always-empty one - the boot self-heal verdict
// could never fire ("No self-update recorded" after every update). All
// lastUpdate access now goes through FLOW context ('file' store), like
// NR-Climate's clu0013/clu0052, which is live-proven on the same instance.
(function v0720() {
  const bf2 = brainNode.func, vf2 = verfnNode.func;
  check(bf2.indexOf("context.set('lastUpdate'") === -1 && bf2.indexOf("context.get('lastUpdate'") === -1,
    'v0.7.20: brain must not touch lastUpdate through node context');
  check(vf2.indexOf("context.set('lastUpdate'") === -1 && vf2.indexOf("context.get('lastUpdate'") === -1,
    'v0.7.20: verfn must not touch lastUpdate through node context');
  check(bf2.split("flow.set('lastUpdate'").length - 1 === 7,
    'v0.7.20: brain must write exactly 7 lastUpdate outcomes via flow context (fail / deploying / deploying-rollback / rolled-back / rollback-409 / ok / update-409)');
  check(vf2.split("flow.set('lastUpdate'").length - 1 === 4 && vf2.split("flow.get('lastUpdate', 'file')").length - 1 === 2,
    'v0.7.20/24: verfn must read the marker via flow file context (3 healed verdicts + the v0.7.24 cleanup fold: 4 flow.set / 2 flow.get)');
})();

// --- v0.7.17: dead globals fixed + the MIN_DAAL setting widget (NR-Climate v0.6.9 companion) ---
(function v0717() {
  const sl = byId.get('ac5c855a4203b94a');
  check(!!sl && sl.func.indexOf("global.get('Sunscreen.Light_Down'") !== -1 &&
        sl.func.indexOf("global.get('Sunscreen.Light_Up'") !== -1,
    'v0.7.17: Sunscreen Light must read the real Sunscreen.Light_* setpoints');
  check(nodes.every(n => !String(n.func || '').includes("global.get('Tahoma.Light")),
    'v0.7.17: no node may read the never-written Tahoma.Light_* globals');
  const wt = byId.get('536325eae80dc1af');
  check(!!wt && wt.func.indexOf("global.get('Sunscreen.Wind_Setpoint.Awning'") !== -1 &&
        wt.func.indexOf("global.get('Sunscreen.Wind_Setpoint.Zipscreens'") !== -1,
    'v0.7.17: Wind Test must compare against the real Sunscreen.Wind_Setpoint.* globals');
  check(nodes.every(n => !String(n.func || '').includes("global.get('Wind.")),
    'v0.7.17: no node may read the never-written Wind.* globals');
  check(!!wt && wt.func.indexOf('msg.payload <= windZipscreens)\n{\n    msg3.wind') !== -1,
    'v0.7.17: the zipscreens output must use the Zipscreens setpoint (was a windScreens copy-paste)');
  // v0.7.26: the MIN_DAAL setting is retired (NR-Climate v0.6.28 no longer reads it)
  check(!byId.has('a3f5d81c27b4e690'),
    'v0.7.26: the MIN_DAAL numeric must NOT exist (retired with NR-Climate v0.6.28)');
  check(!byId.has('b7c9e21d4f8a6350'),
    'v0.7.26: the MIN_DAAL setpoint function must NOT exist');
  check(nodes.every(n => !String(n.func || '').includes('Climate.Ventilation.MIN_DAAL')),
    'v0.7.26: no node may read or write the retired Climate.Ventilation.MIN_DAAL global');
})();

// --- v0.7.18: dead-node sweep unblocks full-flow deploys (HA bridge v1.5.x) ---
(function v0718() {
  check(brainFunc.includes('function deadSweep(flows)'),
    'v0.7.18: the brain must define deadSweep in the carryOver block');
  check(brainFunc.includes('deadSweep(st.merged)'),
    'v0.7.18: the merge phase must sweep st.merged before the deploy');
  check(brainFunc.includes("n.type === 'subflow' && n.name === 'Zonnescherm service'"),
    'v0.7.18: the sweep must match the dead subflow by id/type/name');
  check(brainFunc.includes('st.report.dead = swept.removed;'),
    'v0.7.18: the sweep result must land in the report');
  check(brainFunc.includes('Dead node(s) removed: '),
    'v0.7.18: the success toast must report the swept nodes');
  if (coApi && typeof coApi.deadSweep === 'function') {
    const healthy = { id: 'fff001', type: 'subflow', name: 'A healthy subflow', wires: [] };
    const plain = { id: 'fn1', type: 'function', z: CFG.tabId, name: 'N', wires: [] };
    const deadDef = { id: '090dd6fdbc576709', type: 'subflow', name: 'Zonnescherm service', wires: [] };
    const deadInt = { id: '090dd6fdbc576709.1', type: 'function', z: '090dd6fdbc576709', name: 'svc', wires: [] };
    const deadInst = { id: 'inst1', type: 'subflow:090dd6fdbc576709', z: CFG.tabId, name: 'Zonnescherm service call', wires: [[]] };
    const sw = coApi.deadSweep([healthy, plain, deadDef, deadInt, deadInst]);
    check(sw.flows.length === 2 && sw.flows[0] === healthy && sw.flows[1] === plain,
      'v0.7.18: deadSweep must remove exactly the dead definition + internal + instance, keeping everything else');
    check(sw.removed.length === 3 && sw.removed.join('; ').indexOf('Zonnescherm service') !== -1,
      'v0.7.18: deadSweep must report the removed nodes');
  } else {
    check(false, 'v0.7.18: deadSweep not exported from the carryOver block');
  }
})();


// --- v0.7.21: MIN_DAAL widget rename + boot display-default ---
(function v0721() {
  check(!byId.has('a3f5d81c27b4e690'),
    'v0.7.26: the MIN_DAAL numeric is retired (the v0.7.21 rename is history)');
  const bl21 = byId.get('fc59f9630da6600b');
  check(!!bl21 && bl21.func.indexOf('Climate.Ventilation.MIN_DAAL") v = 1.0') === -1,
    'v0.7.26: the v0.7.21 boot display-default for MIN_DAAL must be gone with the widget');
})();


// --- v0.7.22: deadSweep also removes the two legacy Control-group spacers ---
// Live-found 15 Dec: the pre-0.6.6 Climate dashboard left two ui_spacer config
// nodes on the Climate canvas inside the Somfy-owned Control group (orders 7/8);
// neither merge ever claimed them, and with Balkondeur at order 7 since v0.7.14
// the order-7 spacer rendered as an empty row between Balkonraam and Balkondeur.
(function v0722() {
  check(brainFunc.includes("var SPACERS = ['e11e395809ffeeaa', 'f7052620bb07dad8'];"),
    'v0.7.22: deadSweep must target the two legacy spacer ids explicitly');
  if (coApi && typeof coApi.deadSweep === 'function') {
    const leg1 = { id: 'e11e395809ffeeaa', type: 'ui_spacer', name: 'spacer', group: 'a2e65bc36447190d', order: 7, width: 6, height: 1, z: '4158a6db1a01f479' };
    const leg2 = { id: 'f7052620bb07dad8', type: 'ui_spacer', name: 'spacer', group: 'a2e65bc36447190d', order: 8, width: 6, height: 1, z: '4158a6db1a01f479' };
    const keepSp = { id: 'fixture.other.spacer', type: 'ui_spacer', name: 'innocent', group: 'x', order: 1, width: 1, height: 1 };
    const keep = { id: 'fn2', type: 'function', z: CFG.tabId, name: 'M', wires: [] };
    const sw = coApi.deadSweep([keep, keepSp, leg1, leg2]);
    check(sw.flows.length === 2 && sw.flows[0] === keep && sw.flows[1] === keepSp,
      'v0.7.22: deadSweep must remove exactly the two legacy spacers, keeping other spacers and nodes');
    check(sw.removed.length === 2, 'v0.7.22: deadSweep must report the two removed spacers');
  } else {
    check(false, 'v0.7.22: deadSweep not exported from the carryOver block');
  }
})();

// --- v0.7.23: boot dead-node sweep (one press, no equal-version re-press) ---
// Live UX finding (15 Dec): the press that installs new sweep code always
// runs the OLD brain (catch-22), so a sweep that only fires inside the
// update machine needs a SECOND, equal-version press to ever run. v0.7.23
// moves the check to boot: the boot inject feeds the brain too, the brain
// GETs /flows on every flow start and deploys the swept set only when
// deadSweep actually finds something (a clean instance stays silent: no
// deploy, no toast, no status noise; after a cleanup deploy the restart
// re-runs the check, finds nothing, and stops).
(function v0723() {
  const bi = byId.get('somfyupd.boot');
  check(!!bi && bi.payload === 'boot' && bi.once === true,
    'v0.7.23: the boot trigger must stay the payload-boot once-inject');
  check(!!bi && Array.isArray(bi.wires[0]) &&
        bi.wires[0].indexOf('somfyupd.verfn') !== -1 && bi.wires[0].indexOf('somfyupd.brain') !== -1,
    'v0.7.23: the boot inject must feed BOTH verfn and the brain (boot-sweep trigger)');
  check(brainFunc.includes("msg.payload === 'boot' && !msg.somfyPhase"),
    'v0.7.23: the brain must run the dead-node check on the boot inject message');
  check(brainFunc.includes("msg.somfyPhase === 'bsflows'") && brainFunc.includes("msg.somfyPhase === 'bsdeploy'"),
    'v0.7.23: the brain must own the bsflows + bsdeploy phases');
  check(brainFunc.indexOf("flow.set('bsPending'") !== -1 &&
        brainFunc.indexOf("flow.set('bsPending'") < brainFunc.indexOf("h, 'bsdeploy'"),
    'v0.7.23: the boot sweep must write the bsPending outcome marker BEFORE the deploy POST (v0.7.15 pattern)');
  check(brainFunc.indexOf('if (st.bs && st.bs.inFlight)') !== -1,
    'v0.7.23: a press during the boot cleanup must be refused, not interleaved');
  check(brainFunc.includes("const resume = bsLive ? 'bsflows'"),
    'v0.7.23: a 401 from the boot sweep must resume bsflows after the token, not the press');
  check((verfnNode.func || '').includes("flow.get('bsPending', 'file')"),
    'v0.7.23: verfn must report the boot-cleanup outcome from the bsPending marker');
  check((verfnNode.func || '').includes('done: true'),
    'v0.7.23: verfn must mark the verdict done so it reports once, not on every boot');
})();

// v0.7.23 behavioral: the REAL brain + verfn through the boot-sweep cycle
(function v0723sim() {
  const mk = () => {
    const store = {}, flowStore = {};
    return {
      ctx: { get: k => store[k], set: (k, v) => { store[k] = v; } },
      flow: { get: k => flowStore[k], set: (k, v) => { flowStore[k] = v; } },
      flowStore, store,
    };
  };
  const brainFn = new Function('context', 'flow', 'env', 'msg', 'node', brainNode.func + '\n');
  const nodeMock = { log: () => {}, status: () => {}, warn: () => {}, error: () => {} };
  const run = (c, m) => brainFn(c.ctx, c.flow, { get: () => undefined }, m, nodeMock);
  const spacer1 = { id: 'e11e395809ffeeaa', type: 'ui_spacer', name: 'spacer', group: 'a2e65bc36447190d', order: 7, z: '4158a6db1a01f479' };
  const spacer2 = { id: 'f7052620bb07dad8', type: 'ui_spacer', name: 'spacer', group: 'a2e65bc36447190d', order: 8, z: '4158a6db1a01f479' };
  const someTab = { id: 'other-tab', type: 'tab', label: 'Other' };
  const someNode = { id: 'n1', type: 'function', z: 'other-tab', name: 'F', wires: [] };

  // dirty instance: boot -> GET -> swept deploy, silent on toast + status
  let c = mk();
  let r = run(c, { payload: 'boot' });
  check(Array.isArray(r) && r[0] && r[0].somfyPhase === 'bsflows' && r[0].method === 'GET' &&
        String(r[0].url).indexOf('/flows') !== -1,
    'v0.7.23 sim: boot must GET /flows (bsflows phase)');
  check(r[0] && r[0].headers['Node-RED-API-Version'] === 'v2',
    'v0.7.23 sim: the boot GET /flows must request API v2 (rev in the response)');
  check(r[1] === null && r[2] === null,
    'v0.7.23 sim: the boot check itself must be silent (no toast, no status overwrite)');
  r = run(c, { somfyPhase: 'bsflows', statusCode: 200, payload: { flows: [someTab, someNode, spacer1, spacer2], rev: 'bs-rev-1' } });
  check(Array.isArray(r) && r[0] && r[0].somfyPhase === 'bsdeploy' && r[0].method === 'POST',
    'v0.7.23 sim: dead nodes at boot must produce the swept deploy POST');
  let bsBody = null; try { bsBody = JSON.parse(r[0].payload); } catch (e) {}
  check(bsBody && bsBody.rev === 'bs-rev-1' && Array.isArray(bsBody.flows) &&
        bsBody.flows.length === 2 && !bsBody.flows.some(n => n.type === 'ui_spacer'),
    'v0.7.23 sim: the boot deploy must carry the swept set with the fresh rev');
  check(r[0].headers['Node-RED-Deployment-Type'] === 'full' && r[0].headers['Node-RED-API-Version'] === 'v2',
    'v0.7.23 sim: the boot deploy must be a full v2 deploy');
  check(c.flowStore.bsPending && c.flowStore.bsPending.count === 2 && !c.flowStore.bsPending.done,
    'v0.7.23 sim: the boot deploy must be preceded by the bsPending marker (the response dies in the restart)');
  check(c.flowStore.lastUpdate === undefined,
    'v0.7.23 sim: the boot sweep must never touch lastUpdate');

  // response lands anyway: 200 keeps the marker, 409 drops it (nothing deployed)
  r = run(c, { somfyPhase: 'bsdeploy', statusCode: 200 });
  check(r === null && c.flowStore.bsPending && c.flowStore.bsPending.count === 2,
    'v0.7.23 sim: a landed 200 keeps bsPending for the verfn boot verdict');
  c = mk(); run(c, { payload: 'boot' });
  run(c, { somfyPhase: 'bsflows', statusCode: 200, payload: { flows: [someTab, spacer1], rev: 'bs-rev-2' } });
  r = run(c, { somfyPhase: 'bsdeploy', statusCode: 409 });
  check(r === null && c.flowStore.bsPending === null,
    'v0.7.23 sim: a 409 deploys nothing - the marker must be dropped for the next boot retry');

  // clean instance: one GET, then complete silence
  c = mk();
  run(c, { payload: 'boot' });
  r = run(c, { somfyPhase: 'bsflows', statusCode: 200, payload: { flows: [someTab, someNode], rev: 'bs-rev-3' } });
  check(r === null && c.flowStore.bsPending === undefined && c.flowStore.lastUpdate === undefined,
    'v0.7.23 sim: a clean instance must stay completely silent (no deploy, no markers)');

  // press during the boot sweep: refused with a hint, no version.json fetch
  c = mk(); run(c, { payload: 'boot' });
  r = run(c, { payload: 'update' });
  check(Array.isArray(r) && r[0] === null && String((r[1] || {}).payload).indexOf('press again') !== -1,
    'v0.7.23 sim: a press during the boot cleanup must be refused with a retry hint');
  // boot during an in-flight press: the press outranks the cleanup
  c = mk(); c.store.st = { pending: 'update' };
  r = run(c, { payload: 'boot' });
  check(r === null, 'v0.7.23 sim: a boot during an in-flight press must stay quiet (press outranks cleanup)');

  // non-200 GET at boot: silent stop
  c = mk(); run(c, { payload: 'boot' });
  r = run(c, { somfyPhase: 'bsflows', statusCode: 500 });
  check(r === null && !((c.store.st || {}).bs || {}).inFlight, 'v0.7.23 sim: a failed boot GET must stop silently');

  // network error during the boot GET: silent, no lastUpdate pollution
  c = mk(); run(c, { payload: 'boot' });
  r = run(c, { somfyPhase: 'bsflows', error: { message: 'ECONNRESET' } });
  check(r === null && c.flowStore.lastUpdate === undefined,
    'v0.7.23 sim: a network error in the boot check must not masquerade as an update failure');

  // 401 with credentials: the token dance resumes bsflows
  c = mk();
  const envAuth = { get: (k) => (k === 'SOMFY_ADMIN_USER' ? 'u' : (k === 'SOMFY_ADMIN_PASS' ? 'p' : undefined)) };
  const runAuth = (m) => brainFn(c.ctx, c.flow, envAuth, m, nodeMock);
  r = runAuth({ payload: 'boot' });
  r = runAuth({ somfyPhase: 'bsflows', statusCode: 401 });
  check(Array.isArray(r) && r[0] && r[0].somfyPhase === 'token' && String(r[0].url).indexOf('/auth/token') !== -1,
    'v0.7.23 sim: a 401 during the boot check must run the token dance');
  r = runAuth({ somfyPhase: 'token', statusCode: 200, payload: { access_token: 'tk' } });
  check(Array.isArray(r) && r[0] && r[0].somfyPhase === 'bsflows' && r[0].headers['Authorization'] === 'Bearer tk',
    'v0.7.23 sim: the token must resume the boot sweep (bsflows) with the bearer header');

  // verfn verdict (v0.7.24 semantics): the cleanup note folds into the
  // persistent lastUpdate record, so it survives restarts - shown every
  // boot, never appended twice, overwritten by the next update outcome
  const vf = mk();
  vf.flowStore.lastUpdate = { status: 'ok: running 0.7.24 (recovered at boot)', version: '0.7.24', at: '2026-12-15T08:00:00.000Z' };
  vf.flowStore.bsPending = { count: 2, names: ['ui_spacer spacer', 'ui_spacer spacer'], at: '2026-12-15T00:00:00.000Z' };
  const verfnFn = new Function('context', 'flow', 'env', 'msg', 'node', verfnNode.func + '\n');
  const vrun = () => verfnFn({ get: () => undefined, set: () => {} }, vf.flow, { get: () => undefined }, {}, { log: () => {} });
  let vb = vrun();
  check(Array.isArray(vb) && String(vb[1].payload).indexOf('boot cleanup removed 2 dead node(s)') !== -1,
    'v0.7.23/24 sim: verfn must report the boot cleanup on the status line');
  check(vf.flowStore.lastUpdate && String(vf.flowStore.lastUpdate.status).indexOf('boot cleanup removed 2 dead node(s)') !== -1,
    'v0.7.24 sim: the cleanup note must be folded into the persistent lastUpdate record');
  check(vf.flowStore.bsPending && vf.flowStore.bsPending.done === true,
    'v0.7.23 sim: verfn must mark the verdict done after reporting it');
  vb = vrun();
  check(String(vb[1].payload).indexOf('boot cleanup removed 2 dead node(s)') !== -1 &&
        String(vb[1].payload).split('boot cleanup').length - 1 === 1,
    'v0.7.24 sim: the note must persist across boots and never be appended twice');
})();

// --- v0.7.24: durable boot-cleanup logging (status fold + machine-log lines) ---
// Live finding (15 Dec): the v0.7.23 one-shot verdict lived for exactly one
// boot - the Climate press minutes later restarted the flows and the only
// dashboard trace of an automatic full-flow deploy was gone. v0.7.24 folds
// the outcome into the persistent lastUpdate record and adds node.log /
// node.warn machine lines so the sweep is auditable.
(function v0724() {
  check((verfnNode.func || '').includes("+ boot cleanup removed"),
    'v0.7.24: verfn must fold the cleanup note into the persistent lastUpdate status');
  check(brainFunc.includes("[NR-Somfy] boot cleanup: sweeping"),
    'v0.7.24: the sweep deploy must log a machine line when it removes nodes');
  check(brainFunc.includes("boot cleanup: skipped"),
    'v0.7.24: silent sweep failures must leave a node.warn trace');
})();

// v0.7.24 behavioral: warn on 409, zero log noise on a clean boot
(function v0724sim() {
  const mk = () => {
    const store = {}, flowStore = {};
    return {
      ctx: { get: k => store[k], set: (k, v) => { store[k] = v; } },
      flow: { get: k => flowStore[k], set: (k, v) => { flowStore[k] = v; } },
      flowStore, store,
    };
  };
  const brainFn = new Function('context', 'flow', 'env', 'msg', 'node', brainNode.func + '\n');
  const rec = () => { const r = { log: () => { r.logs = (r.logs || 0) + 1; }, warn: (t) => { r.warns = (r.warns = []).concat([t]); }, status: () => {}, error: () => {} }; return r; };
  const run = (c, r, m) => brainFn(c.ctx, c.flow, { get: () => undefined }, m, r);
  const someTab = { id: 'other-tab', type: 'tab', label: 'Other' };
  const spacer1 = { id: 'e11e395809ffeeaa', type: 'ui_spacer', name: 'spacer', group: 'a2e65bc36447190d', order: 7, z: '4158a6db1a01f479' };

  // 409 on the boot deploy: marker dropped AND a warn trace
  let c = mk(); let r = rec();
  run(c, r, { payload: 'boot' });
  run(c, r, { somfyPhase: 'bsflows', statusCode: 200, payload: { flows: [someTab, spacer1], rev: 'r' } });
  run(c, r, { somfyPhase: 'bsdeploy', statusCode: 409 });
  check(c.flowStore.bsPending === null && r.warns && r.warns.some(w => String(w).indexOf('retried at the next boot') !== -1),
    'v0.7.24 sim: a 409 boot deploy must drop the marker and leave a warn trace');

  // clean boot: one GET, zero log/warn lines (no log spam on every restart)
  c = mk(); r = rec();
  run(c, r, { payload: 'boot' });
  run(c, r, { somfyPhase: 'bsflows', statusCode: 200, payload: { flows: [someTab], rev: 'r2' } });
  check(!r.logs && !(r.warns || []).length,
    'v0.7.24 sim: a clean boot must stay completely log-silent');
})();


// --- v0.7.26: wind retraction restored + MIN_DAAL/Kantoor/Garage retirement ---
// Cross-repo audit finding (26 Dec): the legacy Tahoma flow retracted the
// screens in strong wind (its final-else fallback branch); the extraction kept
// only the hold branch, so with sun + heat + too much wind nothing retracted.
// v0.7.26 puts the wind branch back as the FIRST branch inside the OnOff
// guard: gust protection outranks shading, per-family polarity (awnings
// retract with close_cover, zipscreens with open_cover), and the wind branch
// is the only branch that physically commands non-kitchen covers (the sun
// branches stay display-only, exactly as before).
(function v0726() {
  const WIND_ROOMS = [
    { id: 'd166203d735fae5f', name: 'Woonkamer', tempKey: 'Climate.Livingroom.Temperature',
      spKey: 'Sunscreen.Livingroom.Temp_setpoint',
      src: "[{ payload: true, topic: 'woonkamer' }, { payload: true, topic: 'kitchen' }]",
      windMsg: [{ payload: true, topic: 'woonkamer' }, { payload: true, topic: 'kitchen' }],
      sunMsg: { payload: false, topic: 'kitchen' }, coldMsg: { payload: true, topic: 'kitchen' } },
    { id: '1eaab033f68f4aeb', name: '2e Verdieping', tempKey: 'Climate.2ndfloor.Temperature',
      spKey: 'Sunscreen.2ndfloor.Temp_setpoint',
      src: "[{ payload: false, topic: 'balkondeur' }, { payload: false, topic: 'balkonraam' }]",
      windMsg: [{ payload: false, topic: 'balkondeur' }, { payload: false, topic: 'balkonraam' }],
      sunMsg: { payload: true }, coldMsg: { payload: false } },
    { id: '2dc60a25e7b4e180', name: 'Slaapkamer', tempKey: 'Climate.Bedroom.Temperature',
      spKey: 'Sunscreen.Bedroom.Temp_setpoint',
      src: "{ payload: false, topic: 'slaapkamer' }",
      windMsg: { payload: false, topic: 'slaapkamer' },
      sunMsg: { payload: true }, coldMsg: { payload: false } },
    { id: '10505c1f6d64de38', name: 'Gym', tempKey: 'Climate.Gym.Temperature',
      spKey: 'Sunscreen.Gym.Temp_setpoint',
      src: "{ payload: false, topic: 'gym' }",
      windMsg: { payload: false, topic: 'gym' },
      sunMsg: { payload: true }, coldMsg: { payload: false } },
  ];
  const deepEq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  for (const room of WIND_ROOMS) {
    const n = byId.get(room.id);
    check(!!n, 'v0.7.26: ' + room.name + ' function must exist');
    if (!n) continue;
    const f = n.func;
    const onOff = f.indexOf('if (OnOff == true) {');
    const wind = f.indexOf('if (Wind_PV >= Wind_SP) {');
    const sun = f.indexOf('else if (Lichtsensor > LuxDown');
    check(onOff !== -1 && wind > onOff && sun > wind,
      'v0.7.26: ' + room.name + ' wind branch must be the first branch inside the OnOff guard');
    check(f.indexOf(room.src) !== -1,
      'v0.7.26: ' + room.name + ' wind branch must command the room covers with the right polarity');
    const runReal = (over, licht) => {
      const store = Object.assign({
        'Sunscreen.Light_Down': 300, 'Sunscreen.Light_Up': 100, 'TahomaSwitch': true,
        'Sunscreen.Wind_PV': 3, 'Sunscreen.Wind_Setpoint.Awning': 5, 'Sunscreen.Wind_Setpoint.Zipscreens': 5,
        'Zolder_dT': 0, 'Gym_dT': 0,
        [room.tempKey]: 30, [room.spKey]: 25,
      }, over);
      const fn = new Function('msg', 'global', 'node', f);
      return fn({ payload: licht }, { get: (k) => store[k] }, { warn: () => {} });
    };
    // windy + sunny + hot -> wind retraction, not the sun deploy
    let out = runReal({ 'Sunscreen.Wind_PV': 7 }, 900);
    check(deepEq(out[0], room.windMsg) && String(out[1].payload).startsWith(String.fromCodePoint(0x1F4A8)),
      'v0.7.26 sim: ' + room.name + ' windy+sunny+hot must take the wind branch (' + JSON.stringify(out[0]) + ')');
    check(String(out[1].payload).indexOf('7/5') !== -1,
      'v0.7.26 sim: ' + room.name + ' wind status must show the wind value and setpoint');
    // calm + sunny + hot -> the existing sun deploy
    out = runReal({}, 900);
    check(deepEq(out[0], room.sunMsg), 'v0.7.26 sim: ' + room.name + ' calm+sunny+hot must keep the sun deploy');
    // windy + dark + cold -> wind retraction outranks the dark/cold retract
    out = runReal({ 'Sunscreen.Wind_PV': 7, [room.tempKey]: 15 }, 50);
    check(deepEq(out[0], room.windMsg) && String(out[1].payload).startsWith(String.fromCodePoint(0x1F4A8)),
      'v0.7.26 sim: ' + room.name + ' windy+dark+cold must take the wind branch');
    // calm + dark + cold -> the existing retract, no wind status
    out = runReal({ [room.tempKey]: 15 }, 50);
    check(deepEq(out[0], room.coldMsg) && !String(out[1].payload).startsWith(String.fromCodePoint(0x1F4A8)),
      'v0.7.26 sim: ' + room.name + ' calm+dark+cold must keep the existing retract');
    // undefined wind reading -> NaN-safe fallthrough to the existing chain
    out = runReal({ 'Sunscreen.Wind_PV': undefined, [room.tempKey]: 15 }, 50);
    check(deepEq(out[0], room.coldMsg),
      'v0.7.26 sim: ' + room.name + ' an undefined wind reading must fall through to the existing branches');
    // master switch off -> silent
    out = runReal({ 'Sunscreen.Wind_PV': 7, 'TahomaSwitch': false }, 900);
    check(out[0] === null, 'v0.7.26 sim: ' + room.name + ' master off must stay silent');
    // msg3 keeps feeding the chart
    out = runReal({ 'Sunscreen.Wind_PV': 7 }, 900);
    check(!!out[2] && out[2].payload === 30, 'v0.7.26 sim: ' + room.name + ' msg3 must keep feeding the chart');
  }
  // Kantoor + Garage retirement: dead chart feeders (sources never written)
  for (const id of ['482b3afc4f077d5d', 'd62959753d58aee5', '824811daae60ad75',
                    'd3339474a6baeef1', 'a4c7ca9492226a94', 'd2aa842a933bd081'])
    check(!byId.has(id), 'v0.7.26: retired Kantoor/Garage node ' + id + ' must NOT exist');
  check(nodes.every(n => !String(n.func || '').includes('Climate.Office.Temperature')),
    'v0.7.26: no node may read the never-written Climate.Office.Temperature');
  check(nodes.every(n => !String(n.func || '').includes('EvoHome.Garage')),
    'v0.7.26: no node may read the never-written EvoHome.Garage_* globals');
  const feeders = nodes.filter(n => (n.wires || []).some(w => (w || []).includes('566546da77f190ca')));
  const topics = feeders.map(n => (n.rules || []).map(r => r.to).join(',')).sort().join('|');
  check(feeders.length === 5 && topics === 'PV_2eVerdieping|PV_Babykamer|PV_Gym|PV_Slaapkamer|PV_Woonkamer',
    'v0.7.26: the room chart must keep exactly the five live PV feeders, got: ' + topics);
  const smooth = byId.get('04421a302892d6b4');
  check(!!smooth && smooth.wires[0].length === 7 &&
        !smooth.wires[0].includes('482b3afc4f077d5d') && !smooth.wires[0].includes('d3339474a6baeef1'),
    'v0.7.26: the smoothing node must feed the 7 live room functions (Kantoor/Garage pruned)');
  // boot loader: 10 outputs, the MIN_DAAL row and its v0.7.21 default gone
  const bl26 = byId.get('fc59f9630da6600b');
  check(!!bl26 && bl26.outputs === 10 && (bl26.outputLabels || [])[9] === 'Humidity Delta' &&
        bl26.wires.length === 10 && !JSON.stringify(bl26.wires).includes('a3f5d81c27b4e690'),
    'v0.7.26: the boot loader must have 10 outputs, the last restoring Humidity Delta');
  check(!!bl26 && bl26.func.includes('"Climate.Humidity.Delta"') &&
        !bl26.func.includes('Climate.Ventilation.MIN_DAAL'),
    'v0.7.26: the boot LOADS table must carry the 10 live rows without the retired MIN_DAAL global');
  check(!!bl26 && bl26.func.indexOf('v = 1.0') === -1,
    'v0.7.26: the v0.7.21 MIN_DAAL display-default exception must be gone from the boot loader');
})();

console.log(`${CFG.harnessName}: pass=${pass} fail=${fail}`);
for (const f of failures) console.log(`  FAIL: ${f}`);
process.exit(fail === 0 ? 0 : 1);
