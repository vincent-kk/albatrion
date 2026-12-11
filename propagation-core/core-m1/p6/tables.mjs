// Probe 6 item 4 tables: node p6/tables.mjs <instrument.jsonl> <core-report.json> [<base-report.json>] [label]
// Joins the router's per-test instrument lines with Vitest's JSON report by file and full test name.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

const [instrumentPath, reportPath, basePath, label = ''] = process.argv.slice(2);
const lines = readFileSync(instrumentPath, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
const report = JSON.parse(readFileSync(reportPath, 'utf8'));
const base = basePath && existsSync(basePath) ? JSON.parse(readFileSync(basePath, 'utf8')) : null;

const key = (file, name) => `${file}::${name}`;
const inst = new Map();
const rootLines = [];
for (const l of lines) {
  if (l.kind === 'test') inst.set(key(l.file, l.name), l);
  else if (l.kind === 'root') rootLines.push(l);
}
const baseStatus = new Map();
if (base) for (const f of base.testResults) for (const a of f.assertionResults) baseStatus.set(key(f.name, a.fullName), a.status);

const INTERNALS = /settle\/(solve|operation|react|commit|utils|types)\b|settlementState/;
const internalsCache = new Map();
const SRC = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/';
const resolveImport = (from, spec) => {
  const base = spec.startsWith('@/schema-form/') ? SRC + spec.slice(14) : spec.startsWith('.') ? join(dirname(from), spec) : null;
  if (!base) return null;
  for (const c of [base, base + '.ts', base + '.tsx', base + '/index.ts']) if (existsSync(c) && !c.endsWith('/')) try { if (readFileSync(c)) return c; } catch {}
  return null;
};
/** A test file reads the product engine's internals when it, or a test helper it imports (any depth, files under __tests__), imports settle internals or reads the settlement state. */
const readsInternals = (file, seen = new Set()) => {
  if (internalsCache.has(file)) return internalsCache.get(file);
  if (seen.has(file)) return false;
  seen.add(file);
  let text = '';
  try { text = readFileSync(file, 'utf8'); } catch { return false; }
  let hit = INTERNALS.test(text);
  if (!hit) for (const m of text.matchAll(/from\s+'([^']+)'/g)) {
    const target = resolveImport(file, m[1]);
    if (target && target.includes('/__tests__/') && readsInternals(target, seen)) { hit = true; break; }
  }
  internalsCache.set(file, hit);
  return hit;
};

const t = { files: 0, run: 0, skipped: 0, cat: { all: [0, 0], some: [0, 0], none: [0, 0] }, missing: 0 };
const causes = new Map();
const addCause = (cause, example) => {
  const c = causes.get(cause) ?? { count: 0, example };
  c.count++;
  causes.set(cause, c);
};
const failedCore = [];
for (const f of report.testResults) {
  t.files++;
  for (const a of f.assertionResults) {
    if (a.status !== 'passed' && a.status !== 'failed') { t.skipped++; continue; }
    t.run++;
    const i = inst.get(key(f.name, a.fullName));
    if (!i) t.missing++;
    const cat = !i ? 'none' : i.touchedCore > 0 && i.touchedProduct === 0 && i.unrouted === 0 ? 'all' : i.touchedCore > 0 ? 'some' : 'none';
    t.cat[cat][a.status === 'passed' ? 0 : 1]++;
    if (a.status === 'failed' && cat !== 'none') {
      const short = f.name.replace(/.*schema-form\//, '');
      const example = `${short} :: ${a.fullName}`.slice(0, 200);
      const msg = (a.failureMessages?.[0] ?? '').split('\n')[0].slice(0, 160);
      const ops = Object.keys(i.opNotImplemented);
      if (ops.length || /CoreOperationNotImplemented|operation not implemented/.test(msg)) addCause(`operation not implemented: ${ops[0] ?? msg.slice(0, 80)}`, example);
      else if ((a.failureMessages?.[0] ?? '').includes('core-m1/')) { addCause('core defect: error thrown in the core or its entries', example); failedCore.push({ example, msg }); }
      else if (baseStatus.get(key(f.name, a.fullName)) === 'failed') addCause('fails on the product engine too (baseline)', example);
      else if (readsInternals(f.name)) addCause('test reads product engine internals', example);
      else { addCause('core defect or undetermined', example); failedCore.push({ example, msg }); }
    }
  }
}
const roots = { attached: 0, core: 0, product: 0, unrouted: 0, switched: 0 };
const features = {};
for (const l of rootLines) {
  roots.attached++;
  if (l.engine === 'core') roots.core++;
  else { roots.product++; features[l.feature] = (features[l.feature] ?? 0) + 1; }
}
for (const l of inst.values()) { roots.unrouted += l.unrouted; roots.switched += l.switched; }
const rootFiles = new Set(rootLines.map((l) => l.file)).size;
const ranked = Object.entries(features).sort((a, b) => b[1] - a[1]);
const out = [];
out.push(`## ${label}`);
out.push(`files ${t.files} (attaching a root ${rootFiles}); tests run ${t.run} (skipped/todo ${t.skipped}; without an instrument line ${t.missing})`);
out.push(`| roots of the test | passed | failed |`, `|---|---|---|`);
out.push(`| every root on the core | ${t.cat.all[0]} | ${t.cat.all[1]} |`);
out.push(`| some roots on the core | ${t.cat.some[0]} | ${t.cat.some[1]} |`);
out.push(`| no root on the core | ${t.cat.none[0]} | ${t.cat.none[1]} |`);
out.push(`roots attached ${roots.attached}, on the core ${roots.core}, routed away ${roots.product} (sum check ${roots.core + roots.product === roots.attached ? 'ok' : 'MISMATCH'}); unrouted entry calls in tests ${roots.unrouted}; engine switches in tests ${roots.switched}`);
const byTest = {};
for (const l of inst.values()) for (const k of Object.keys(l.features)) byTest[k] = (byTest[k] ?? 0) + 1;
const rankedTests = Object.entries(byTest).sort((a, b) => b[1] - a[1]);
out.push(`routed away by feature, tests with such a root: ${rankedTests.map(([k, v]) => `${k} ${v}`).join(', ')}`);
out.push(`routed away by feature: ${ranked.map(([k, v]) => `${k} ${v}`).join(', ')}`);
out.push(`failures on core roots by cause:`);
for (const [c, v] of [...causes.entries()].sort((a, b) => b[1].count - a[1].count)) out.push(`- ${c}: ${v.count} (e.g. ${v.example})`);
console.log(out.join('\n'));
if (process.env.P6_DETAIL || process.argv.includes('--detail')) for (const f of failedCore) console.log(`DETAIL ${f.example}\n   ${f.msg}`);
