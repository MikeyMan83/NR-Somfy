'use strict';
/* Migration-path simulation: exactly what happens on the live instance.
 * - local flows = old flow (repo tab minus updater nodes, every placeholder
 *   filled with a stand-in REAL_ value) + the 9 bootstrap nodes imported
 *   from somfyupd-bootstrap.json (nothing removed, nothing else touched)
 * - press the Flow manager Somfy [Update] row button -> the REAL brain runs all phases
 * - asserts: carry-over fills all 24 field values + 8 func values, the deploy
 *   contains all repo tab nodes free of the dead Zonnescherm-service subflow
 *   (v0.7.18 sweep), the Sync node func carries the instance values,
 *   the toast reports what the real toast will report.
 */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const tab = JSON.parse(fs.readFileSync(path.join(root, 'zonneschermen-tab.json'), 'utf8'));
const boot = JSON.parse(fs.readFileSync(path.join(root, 'somfyupd-bootstrap.json'), 'utf8'));
const brainNode = tab.find(n => n.id === 'somfyupd.brain');
const repoVersion = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).version;

let pass = 0, fail = 0; const failures = [];
const check = (c, m) => { if (c) pass++; else { fail++; failures.push(m); } };

// live old flow: repo tab minus updater set, placeholders filled with REAL_<name>
const PH = /\$\{[^}]*\}/;
const live = tab.filter(n => !(n.id || '').startsWith('somfyupd.'))
  .map(n => { const c = JSON.parse(JSON.stringify(n));
    (function fill(o) { for (const k of Object.keys(o)) { const v = o[k];
      if (typeof v === 'string' && PH.test(v)) o[k] = v.replace(/\$\{([^}]*)\}/g, (mm, nn) => 'REAL_' + nn);
      else if (v && typeof v === 'object') fill(v); } })(c); return c; });

// the instance also runs everything else (other tabs/configs) - irrelevant here
// v0.7.18 fixture: the live instance carries the dangling "Zonnescherm service"
// subflow (broken definition + one leftover internal) that blocks every
// full-flow deploy pre-flight (HA bridge v1.5.x) until the sweep removes it
const DEAD_SUBFLOW = [
  { id: '090dd6fdbc576709', type: 'subflow', name: 'Zonnescherm service', wires: [] },
  { id: '090dd6fdbc576709.1', type: 'function', z: '090dd6fdbc576709', name: 'svc', func: 'return msg;', wires: [] },
];
const instanceFlows = live.concat(JSON.parse(JSON.stringify(boot))).concat(DEAD_SUBFLOW);

// run the real brain
const store = {};       // the brain node's own context (st state)
const flowStore = {};   // shared flow-context store (v0.7.20: lastUpdate lives here)
const ctx = { get: k => store[k], set: (k, v) => { store[k] = v; } };
const flowMock = { get: k => flowStore[k], set: (k, v) => { flowStore[k] = v; } };
const envMock = { get: () => undefined };
const brainFn = new Function('context', 'flow', 'env', 'msg', 'node', brainNode.func + '\n');
const nodeMock = { log: () => {}, status: () => {}, warn: () => {}, error: () => {} };
const run = m => brainFn(ctx, flowMock, envMock, m, nodeMock);

let r = run({ payload: 'update' });
check(Array.isArray(r) && r[0] && r[0].url.includes('version.json'), 'update button fetches version.json');

r = run({ somfyPhase: 'ver', statusCode: 200, payload: { version: repoVersion } });
check(Array.isArray(r) && r[0] && r[0].somfyPhase === 'flow', 'equal version proceeds to flow download (bootstrap rule)');

r = run({ somfyPhase: 'flow', statusCode: 200, payload: JSON.parse(JSON.stringify(tab)) });
check(Array.isArray(r) && r[0] && r[0].somfyPhase === 'adminflows', 'tab validated, proceeds to GET /flows');

// v0.7.4: version skew (stale CDN tab file) must trigger exactly one re-download, then fail clearly
const skewed = JSON.parse(JSON.stringify(tab));
skewed.find(n => n.id === '743a62898f598be4').info = 'stale v0.0.0';
store.st = { pending: 'update', latest: { version: repoVersion, url: 'https://x/y.json' }, flowRetries: 0 };
r = run({ somfyPhase: 'flow', statusCode: 200, payload: skewed });
check(Array.isArray(r) && r[0] && r[0].somfyPhase === 'flow', 'skewed tab file triggers one re-download');
check(r[0] && r[0].url.indexOf('api.github.com/repos/') !== -1, 'skew retry goes to the GitHub API, not the stale raw edge (v0.7.8)');
check(String((r[2] || {}).payload).indexOf('skew') !== -1, 'skew retry sets a legible status line');
r = run({ somfyPhase: 'flow', statusCode: 200, payload: { content: Buffer.from(JSON.stringify(tab)).toString('base64'), encoding: 'base64' } });
check(Array.isArray(r) && r[0] && r[0].somfyPhase === 'adminflows', 'API base64 envelope is decoded and proceeds (v0.7.8)');
store.st.flowRetries = 1;
r = run({ somfyPhase: 'flow', statusCode: 200, payload: skewed });
check(Array.isArray(r) && r[1] && String(r[1].payload).indexOf('stale mix') !== -1, 'second skew fails with the clear CDN-skew message');
store.st = { pending: 'update', latest: { version: repoVersion, url: 'https://x/y.json' } };
r = run({ somfyPhase: 'flow', statusCode: 200, payload: JSON.parse(JSON.stringify(tab)) });
check(Array.isArray(r) && r[0] && r[0].somfyPhase === 'adminflows', 'correct tab after reset proceeds to GET /flows');

r = run({ somfyPhase: 'adminflows', statusCode: 200, payload: { flows: JSON.parse(JSON.stringify(instanceFlows)), rev: 'simrev' } });
check(Array.isArray(r) && r[0] && r[0].somfyPhase === 'nodes', 'merge proceeds to palette pre-flight');
const st = ctx.get('st') || {};
check(st.report && st.report.carried === 24, `carried ${st.report && st.report.carried} != 24`);
check(st.report && st.report.funcFilled === 8, `funcFilled ${st.report && st.report.funcFilled} != 8`);
check(st.report && st.report.unfilled.length === 0, `unexpected unfilled: ${JSON.stringify(st.report && st.report.unfilled)}`);
check(Array.isArray(st.report.dead) && st.report.dead.length === 2, `dead sweep removed ${JSON.stringify(st.report && st.report.dead)} != 2 (v0.7.18)`);

const pal = [
  { types: ['inject', 'function', 'change', 'debug', 'catch', 'http request', 'json', 'smooth',
            'mqtt in', 'mqtt out', 'link in', 'comment', 'delay', 'trigger', 'switch'] },
  { types: ['ui_tab', 'ui_group', 'ui_spacer', 'ui_numeric', 'ui_text', 'ui_chart', 'ui_switch',
            'ui_button', 'ui_toast'] },
  { types: ['ha-get-entities', 'server-state-changed', 'api-call-service', 'api-current-state'] },
];
r = run({ somfyPhase: 'nodes', statusCode: 200, payload: pal });
check(Array.isArray(r) && r[0] && r[0].somfyPhase === 'deploy' && r[0].method === 'POST', 'palette OK -> deploy POST');
check(r[0].headers && r[0].headers['Node-RED-API-Version'] === 'v2', 'deploy POST carries Node-RED-API-Version v2 (v0.7.1 fix)');
check(r[0].headers && r[0].headers['Node-RED-Deployment-Type'] === 'full', 'deploy POST carries Node-RED-Deployment-Type full (v0.7.2 fix)');
check(String((r[2] || {}).payload).indexOf('Deploy sent') !== -1, 'pre-deploy status line says Deploy sent');

let depBody = null; try { depBody = JSON.parse(r[0].payload); } catch (e) {}
check(depBody && !Array.isArray(depBody) && Array.isArray(depBody.flows) && depBody.rev === 'simrev',
  'deploy body is v2 {flows, rev}');
const deployed = depBody ? depBody.flows : [];
check(deployed && deployed.length === tab.length, `deployed ${deployed && deployed.length} != ${tab.length} nodes`);
const depSync = deployed && deployed.find(n => n.id === '337c6178de1af2a1');
check(depSync && /REAL_HA_COVER_SUNEA/.test(depSync.func) && !depSync.func.includes('${HA_COVER_'), 'Sync func carries instance entity ids');
const depCatch = deployed && deployed.find(n => n.id === 'somfyupd.catch');
check(depCatch && JSON.stringify(depCatch.scope) === '["somfyupd.http"]', 'deployed catch scope is somfyupd.http');
const depUrl = deployed && deployed.find(n => n.name === 'Get Zonnescherm State');
check(depUrl && /REAL_TAHOMA_HOST/.test(depUrl.url) && /REAL_TAHOMA_DEVICE_COVER_OID/.test(depUrl.url), 'Tahoma url carries instance values');
check(!deployed.find(n => n.id === '090dd6fdbc576709' || n.z === '090dd6fdbc576709' || n.type === 'subflow:090dd6fdbc576709'),
  'deploy body must be free of the dead Zonnescherm service subflow (v0.7.18 sweep)');

r = run({ somfyPhase: 'deploy', statusCode: 200 });
const toast = (r && r[1] && r[1].payload) || '';
check(toast.includes('24 local value(s) kept'), `toast missing kept count: ${toast}`);
check(flowStore.lastUpdate && String(flowStore.lastUpdate.status).indexOf('ok') !== -1, 'deploy success persists lastUpdate to flow file context (v0.7.3; v0.7.20 flow scope)');
check(toast.includes('8 value(s) filled into code'), `toast missing code fills: ${toast}`);
check(toast.includes('Dead node(s) removed'), `toast missing the dead-node sweep report: ${toast}`);
check(toast.includes(repoVersion), 'toast mentions the new version');

// rollback: re-reads the flows first (fresh rev), then re-deploys the pre-update
// snapshot == the old flow + bootstrap, byte-identically (v0.7.12)
r = run({ payload: 'rollback' });
check(r[0] && r[0].method === 'GET' && r[0].somfyPhase === 'rbflows', 'rollback first re-reads GET /flows for a fresh rev (v0.7.12)');
r = run({ somfyPhase: 'rbflows', statusCode: 200, payload: { flows: [], rev: 'simrev2' } });
check(r[0].headers && r[0].headers['Node-RED-API-Version'] === 'v2' && r[0].headers['Node-RED-Deployment-Type'] === 'full', 'rollback POST carries v2 + Deployment-Type full');
let rolledBody = null; try { rolledBody = JSON.parse(r[0].payload); } catch (e) {}
const rolled = rolledBody ? rolledBody.flows : [];
check(rolledBody && rolledBody.rev === 'simrev2' && Array.isArray(rolled), 'rollback body is v2 {flows, rev} with the FRESH rev');
check(Array.isArray(rolled) && rolled.length === instanceFlows.length, 'rollback body is the pre-update snapshot size');
check(Array.isArray(rolled) && rolled.find(n => n.id === '337c6178de1af2a1') &&
      !rolled.find(n => n.id === '337c6178de1af2a1').func.includes('${HA_COVER_'), 'rollback keeps the old live func');

console.log(`migration sim: pass=${pass} fail=${fail}`);
for (const f of failures) console.log('  FAIL: ' + f);
process.exit(fail ? 1 : 0);
