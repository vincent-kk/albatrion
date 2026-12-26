
import { readFileSync, writeFileSync } from 'node:fs';
import { it, vi } from 'vitest';
import { captureForm, copyWork, listFormDifferences } from '@engine/core/engine/processes/calculate/processes/settle/operate/utils/__tests__/fixtures/captureForm';
import { createSettlementWork } from '@engine/core/engine/processes/calculate/processes/settle/operate/utils/createSettlementWork';
import { J, accept, build, isConflict, mountRoot, norm, readings, same, step, surface } from './lib';
import { checkRebuilt } from './rebuild';
const hook = vi.hoisted(() => ({ run: undefined as any }));
vi.mock('@engine/core/engine/processes/calculate/processes/settle/operate/utils/operate', async (load) => {
  const actual = (await load()) as any;
  return { operate: (es: any, sv: any, op: any) => (hook.run ? hook.run(actual.operate, es, sv, op) : actual.operate(es, sv, op)) };
});
const T = { off: true, n: 0, at: Infinity, fired: false, closed: -1, where: '' };
const G = globalThis as any;
G.__tk = () => { if (T.off) return; if (T.n++ === T.at) { T.fired = true; T.where = String(new Error().stack).split('\n').slice(2, 6).map((l) => l.replace(/.*calculate\//, '')).join(' < '); } if (T.fired) throw new Error('stopped'); };
G.__cl = () => { if (!T.off) T.closed = T.n; };
G.__df = () => { T.off = true; };
const arm = (at: number) => Object.assign(T, { off: false, n: 0, at, fired: false, closed: -1, where: '' });
let seed = 7;
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const atRest = copyWork({ work: createSettlementWork([]) } as any);
const PASS = process.env.PASS!;
const COLS = ['stored', 'solved', 'live', 'key', 'injectKey', 'items', 'members', 'pos', 'chain', 'ownRows', 'unplaced', 'original', 'published'];
const snap = (es: any) => es.state ? [readings(es), COLS.map((c) => c === 'solved' ? es.state[c].map((v: any) => v && typeof v === 'object' && 'selections' in v ? 'facts ' + v.key : norm(v)) : norm(es.state[c])), es.state.liveCount, [...es.state.pending], es.nextRef] : 'none';
const bare = (es: any) => norm({ state: es.state === undefined ? 'none' : 'some', readings: es.readings, sourcePairs: es.sourcePairs, assembled: es.assembled, stale: es.staleSources, idOf: es.idOf, inactive: es.inactive?.owners });
const engineOf = { last: undefined as any };

it('sound', () => {
  const R: any = { forms: 0, refused: 0, inputs: 0, stops: 0, swallowed: 0, afterClose: 0, budget: 0, issues: {} as Record<string, any>, threw: {} };
  const issue = (kind: string, f: any, more: any) => { const k = (R.issues[kind] ??= { count: 0, forms: [], ex: [] }); k.count++; if (!k.forms.includes(f.name)) k.forms.push(f.name); if (k.ex.length < 6) k.ex.push({ name: f.name, ...more }); };
  const lines = process.env.CMP_FILE!.split(',').flatMap((p) => readFileSync(p, 'utf8').trim().split('\n'));
  const [from, to, every] = (process.env.RANGE ?? '0:999999:1').split(':').map(Number);
  for (const [n, line] of lines.entries()) {
    if (n < from || n >= to || n % (every || 1)) continue;
    const f = JSON.parse(line);
    seed = 7 + n * 101;
    const play = (run: any, wrap = (g: () => void, _s: any, _root: any) => accept(g)) => {
      hook.run = undefined; T.off = true;
      const root = build(f);
      hook.run = run;
      try { wrap(() => mountRoot(root), 'load', root); for (const s of f.steps) wrap(() => step(root, s), s, root); } finally { hook.run = undefined; T.off = true; }
      return root;
    };
    /** Play and go past errors of a step, as an application would. */
    const lenient = (g: () => void) => { try { g(); } catch (e: any) { if (e?.message === 'stopped' || e?.message === 'skip') throw e; if (!isConflict(e)) R.threw[String(e.code ?? e.message).slice(0, 60)] = (R.threw[String(e.code ?? e.message).slice(0, 60)] ?? 0) + 1; } };
    const control: any[] = [];
    const surfaces: any[] = []; const starts: number[] = [];
    try { build(f); } catch (e: any) { R.refused++; const w = String(e?.details?.refusal ?? e?.code ?? e?.message).slice(0, 40); (R.why ??= {})[w] = (R.why[w] ?? 0) + 1; continue; }
    try {
      R.forms++;
      play((operate: any, es: any, sv: any, op: any) => {
        engineOf.last = es; arm(Infinity);
        let outcome: any;
        try { outcome = operate(es, sv, op); } finally {
          const ticks = T.n, closed = T.closed; T.off = true; R.inputs++;
          control.push({ ticks, closed, outcome: norm(outcome), snap: PASS === 'fail' || PASS === 'surface' ? snap(es) : 0, kind: op.kind });
          if (outcome?.reports?.at?.(-1)?.kind === 'budget') R.budget++;
          if (es.state) {
            const w = copyWork(es.state);
            if (!same(w, atRest)) issue('work left: ' + Object.keys(w as any).filter((k) => !same((w as any)[k], (atRest as any)[k])).join(), f, { at: control.length - 1, op: norm(op), w: J(norm(w)).slice(0, 400) });
            if (es.state.rebinds.length || es.state.retiredNow.length || es.state.flipped.length) issue('list left', f, { at: control.length - 1 });
            if (PASS === 'rebuild') for (const [kind, more] of checkRebuilt(es, R)) issue(kind, f, { at: control.length - 1, op: norm(op), more });
          }
        }
        return outcome;
      }, (g, _s, root) => { starts.push(control.length); lenient(g); if (PASS === 'surface') surfaces.push(surface(root)); if (process.env.DUMP) (R.dump ??= []).push([f.name, _s, Object.fromEntries(Object.entries(surface(root)).map(([p, v]: any) => [p, J(v[0]) + ' out ' + J(v[1])+' src '+J(v[2])]))]); });
      if (PASS === 'fail') {
        let i = 0;
        play((operate: any, es: any, sv: any, op: any) => {
          const c = control[i++]!;
          const limit = es.state && c.closed >= 0 ? c.closed : c.ticks;
          for (let j = 0; j < Number(process.env.TRIES ?? 3) && limit > 0; j++) {
            const before = es.state ? captureForm(es) : undefined, none = es.state ? 0 : bare(es);
            arm(Math.floor(rnd() * limit));
            let error: any, outcome: any;
            try { outcome = operate(es, sv, op); } catch (e) { error = e; }
            const where = T.where, fired = T.fired; T.off = true;
            if (!fired) { R.notFired = (R.notFired ?? 0) + 1; throw new Error('skip'); }
            if (!error) { R.swallowed++; issue('swallowed', f, { at: i - 1, where, last: norm(outcome?.reports) }); throw new Error('skip'); }
            R.stops++; if (before && T.closed >= 0) { R.afterClose++; throw new Error('skip'); }
            let diff = before ? (es.state ? listFormDifferences(es, before, same) : ['form gone']) : same({ ...bare(es), inactive: 0 }, { ...none as any, inactive: 0 }) ? [] : ['first input left something ' + J(bare(es)).slice(0, 300)];
            if (before && es.state?.operation === before.counters.operation) { R.beforeBegin = (R.beforeBegin ?? 0) + 1; diff = diff.filter((d) => d !== 'state.injections or journal'); }
            if (!before && es.inactive?.owners.size) issue('first input left inactive owners', f, { at: i - 1, where });
            const via = /^[^<]*journalCall/.test(where) ? 'journalCall after the change: ' : '';
            if (es.isSettling) diff.push('isSettling');
            if (diff.length) { issue('left by failure: ' + via + diff.map((d) => d.replace(/\[\d+\]/g, '[]').slice(0, 60)).filter((d, x, a) => a.indexOf(d) === x).join(), f, { at: i - 1, op: norm(op), where, diff: diff.slice(0, 8) }); throw new Error('skip'); }
          }
          arm(Infinity);
          let outcome: any;
          try { outcome = operate(es, sv, op); } finally { T.off = true;
            if (!same(norm(outcome), c.outcome)) issue('retry outcome differs', f, { at: i - 1, op: norm(op), got: J(norm(outcome)).slice(0, 600), exp: J(c.outcome).slice(0, 600) });
            const now = snap(es); if (!same(now, c.snap)) { const part = Array.isArray(now) && Array.isArray(c.snap) ? now.map((x: any, k: number) => same(x, c.snap[k]) ? '' : k === 1 ? COLS.filter((_, y) => !same(x[y], c.snap[1][y])).join('+') : 'part' + k).join('') : 'none'; issue('retry state differs: ' + part, f, { delta: (() => { const o: any[] = []; const w = (a: any, b: any, p: string) => { if (o.length > 5 || same(a, b)) return; if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) w(a[k], b[k], p + '/' + k); } else o.push([p, a, b]); }; w(now, c.snap, ''); return o; })(), at: i - 1, op: norm(op), where: T.where }); } }
          return outcome;
        }, (g) => lenient(g));
      }
      if (PASS === 'exhaust') {
        const warm: any[] = [];
        play((operate: any, es: any, sv: any, op: any) => { arm(Infinity); let o: any; try { o = operate(es, sv, op); } finally { T.off = true; warm.push({ limit: es.state && T.closed >= 0 && warm.length ? T.closed : T.n, outcome: norm(o), snap: snap(es) }); } return o; }, (g) => lenient(g));
        const max = Number(process.env.MAXK ?? 400);
        for (let x = 0; x < warm.length; x++) {
          const every = Math.max(1, Math.ceil(warm[x].limit / max));
          for (let k = Math.floor(rnd() * every); k < warm[x].limit; k += every) {
            let i = 0, stop = false;
            try { play((operate: any, es: any, sv: any, op: any) => {
              const c = warm[i];
              if (i === x) {
                const before = es.state ? captureForm(es) : undefined; arm(k); let error: any;
                try { operate(es, sv, op); } catch (e) { error = e; }
                T.off = true;
                if (!error) { R.swallowed++; stop = true; throw new Error('skip'); }
                R.stops++;
                if (before) { let diff = es.state ? listFormDifferences(es, before, same) : ['form gone']; if (es.state?.operation === before.counters.operation) diff = diff.filter((d) => d !== 'state.injections or journal'); if (diff.length) issue('left by failure: ' + (/^[^<]*journalCall/.test(T.where) ? 'journalCall after the change: ' : '') + diff.map((d) => d.replace(/\[\d+\]/g, '[]').slice(0, 60)).filter((d, y, a) => a.indexOf(d) === y).join(), f, { x, k, where: T.where, diff: diff.slice(0, 6) }); }
              }
              i++;
              const outcome = operate(es, sv, op);
              if (i > x && !stop) {
                if (!same(norm(outcome), c.outcome)) { stop = true; issue('retry outcome differs', f, { x, k, at: i - 1, where: T.where, got: J(norm(outcome)).slice(0, 500), exp: J(c.outcome).slice(0, 500) }); }
                const now = snap(es); if (!same(now, c.snap)) { stop = true; const o: any[] = []; const w = (a: any, b: any, p: string) => { if (o.length > 5 || same(a, b)) return; if (a && b && typeof a === 'object' && typeof b === 'object') { for (const q of new Set([...Object.keys(a), ...Object.keys(b)])) w(a[q], b[q], p + '/' + q); } else o.push([p, a, b]); }; w(now, c.snap, ''); issue('retry state differs', f, { x, k, at: i - 1, where: T.where, o }); }
              }
              return outcome;
            }, (g) => lenient(g)); } catch (e: any) { if (e?.message !== 'skip') throw e; }
          }
        }
      }
      if (PASS === 'surface') {
        let i = 0, s = 0, inject = false;
        play((operate: any, es: any, sv: any, op: any) => {
          if (!inject) return operate(es, sv, op);
          const c = control[i]!;
          const limit = es.state && c.closed >= 0 ? c.closed : c.ticks;
          arm(Math.floor(rnd() * limit));
          try { return operate(es, sv, op); } finally { T.off = true; }
        }, (g, st, root) => {
          for (let j = 0; j < 2; j++) {
          const before = st === 'load' ? undefined : surface(root); i = starts[s]!;
          if (i < (starts[s + 1] ?? control.length)) {
            inject = true; let error: any; const calls = control.length;
            try { g(); } catch (e) { error = e; }
            inject = false; T.off = true;
            if (error) { R.stops++; if (T.closed >= 0 && st !== 'load') { R.afterClose++; throw new Error('skip'); }
              if (error.message !== 'stopped') issue('surface error is another: ' + String(error.code ?? error.message).slice(0, 60), f, { s });
              if (before && !same(surface(root), before)) issue('surface left something', f, { s, st, where: T.where, before: J(before).slice(0, 500), after: J(surface(root)).slice(0, 500) });
            } else { R.swallowed++; if (st !== 'load' && same(surface(root), before)) {} else { throw new Error('skip'); } }
          } }
          lenient(g);
          if (!same(surface(root), surfaces[s])) issue('surface retry differs', f, { s, st, got: J(surface(root)).slice(0, 700), exp: J(surfaces[s]).slice(0, 700) });
          s++;
        });
      }
    } catch (e: any) { if (e?.message !== 'skip') issue('harness: ' + String(e?.message).slice(0, 100), f, { stack: String(e?.stack).slice(0, 700) }); }
  }
  writeFileSync(process.env.CMP_OUT!, J(R, null, 1));
});
