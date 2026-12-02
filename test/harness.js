#!/usr/bin/env node
'use strict';
/* SomfyNR structural harness.
 * Asserts the invariants of the zonneschermen-tab.json flow export before release.
 * Run from the repo root: node test/harness.js
 */
const fs = require('fs');
const path = require('path');

const CFG = {
  harnessName: 'SomfyNR harness',
  tabFile: 'zonneschermen-tab.json',
  totalNodes: 167,
  tabNodes: 160,               // flow nodes with z == tabId
  tabId: '743a62898f598be4',
  tabLabel: 'Somfy Tahoma APIs',
  ownedUiTab: '21daaeaaf5421973',           // ui_tab "Zonneschermen"
  ownedGroups: ['11b8876a7b7e5539', 'cdd6bc3a70d5012e', '85e909c93386b7a6', 'a2e65bc36447190d', 'somfyupd.grp.update'],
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

// --- repo hygiene ---
check(fs.existsSync(path.join(root, 'README.md')), 'README.md missing');
check(fs.existsSync(path.join(root, 'CHANGELOG.md')), 'CHANGELOG.md missing');
const versionFile = path.join(root, 'version.json');
check(fs.existsSync(versionFile), 'version.json missing');
if (fs.existsSync(versionFile)) {
  const v = JSON.parse(fs.readFileSync(versionFile, 'utf8')).version;
  check(/^\d+\.\d+\.\d+(-[A-Za-z0-9.]+)?$/.test(v || ''), `version "${v}" is not semver`);
}

console.log(`${CFG.harnessName}: pass=${pass} fail=${fail}`);
for (const f of failures) console.log(`  FAIL: ${f}`);
process.exit(fail === 0 ? 0 : 1);
