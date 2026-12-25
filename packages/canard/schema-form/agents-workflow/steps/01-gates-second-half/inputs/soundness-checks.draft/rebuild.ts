
import { buildOutput } from '@engine/core/engine/processes/calculate/structures/state/utils/readings/buildOutput';
import { readGroupValue } from '@engine/core/engine/processes/calculate/structures/state/utils/readings/readGroupValue';
import { isField } from '@engine/core/engine/processes/calculate/structures/graph/utils/isField';
import * as K from '@engine/core/engine/processes/calculate/structures/graph/constants/occurrenceKinds';
import { listFormDifferences, captureForm } from '@engine/core/engine/processes/calculate/processes/settle/operate/utils/__tests__/fixtures/captureForm';
import { captureInputEntry } from '@engine/core/engine/processes/calculate/processes/settle/operate/utils/captureInputEntry';
import { discardInput } from '@engine/core/engine/processes/calculate/processes/settle/operate/utils/discardInput';
import { settle } from '@engine/core/engine/processes/calculate/processes/settle/operate/utils/settle';
import { beginOperation } from '@engine/core/engine/processes/calculate/processes/settle/operate/utils/writes/beginOperation';
import { buildReading } from '@engine/core/engine/processes/calculate/processes/settle/collect/utils/buildReading';
import { collectInactiveChanges } from '@engine/core/engine/processes/calculate/processes/settle/collect/utils/inactive/collectInactiveChanges';
import { readRef } from '@engine/core/engine/processes/calculate/processes/settle/utils/lifetimes/readRef';
import { listSubtree } from '@engine/core/engine/processes/calculate/processes/settle/utils/lifetimes/listSubtree';
import { enqueue } from '@engine/core/engine/processes/calculate/processes/settle/utils/queue/enqueue';
import { markRebind } from '@engine/core/engine/processes/calculate/processes/settle/utils/positions/markRebind';
import { J, norm, normReading, same } from './lib';
const { OBJECT, ARRAY, LEAF, VIRTUAL, CELL, FLAG, GATE, SELECTION } = K as any;
const asSet = (v: any) => [...(v ?? [])].sort((a, b) => a - b);
/** Everything the form derives is made again from its sources, its instance tree and its liveness. */
export const checkRebuilt = (es: any, R: any): [string, any][] => {
  const st = es.state, out: [string, any][] = [];
  const add = (kind: string, more: any) => { if (out.length < 12) out.push(['rebuild ' + kind, J(more)?.slice(0, 500)]); };
  const count = (name: string, n = 1) => { const c = (R.checked ??= {}); c[name] = (c[name] ?? 0) + n; };
  if (!st) return out;
  // 1. The instance tree.
  const maps: number[][] = [], ids = new Set<number>();
  const visit = (map: number[], local0 = 0) => {
    maps.push(map); const t = st.template[map[local0]!];
    const g = t;
    for (let i = local0; i < g.count; i++) {
      const id = map[i]!;
      if (st.instanceMap[id] !== map) { visit(st.instanceMap[id]); continue; }
      ids.add(id);
      if (st.kind[id] === ARRAY) {
        const items = st.items[id] ?? [];
        if (items.length !== st.members[id]) add('members', [id, items.length, st.members[id]]);
        items.forEach((item: number, p: number) => { if (st.pos[item] !== p || st.parent[item] !== id) add('pos or parent', [id, item, p, st.pos[item]]); visit(st.instanceMap[item]); });
      }
    }
  };
  visit(st.instanceMap[0]);
  let live = 0;
  st.kind.forEach((k: number, id: number) => { if (st.live[id] && isField(k)) { live++; if (!ids.has(id)) add('live outside the tree', id); } });
  if (live !== st.liveCount) add('liveCount', [live, st.liveCount]);
  for (const [g, bases] of st.freeRanges) for (const b of bases) for (let i = 0; i < g.count - 1; i++) if (ids.has(b + i)) { add('free range in use', [b, i]); break; }
  count('trees');
  // 2. Position cells and readers from outside.
  const readers = new Map<number, Set<number>>(), watch = new Map<number, Set<string>>();
  const read = (at: number, who: number) => (readers.get(at) ?? readers.set(at, new Set()).get(at)!).add(who);
  for (const map of maps) {
    const g = st.template[map[1] ?? map[0]!] === undefined ? st.template[map[0]!] : st.template[map[0]!];
    for (let i = 0; i < g.count; i++) {
      if (st.instanceMap[map[i]!] !== map) continue;
      if (g.formula[i] || g.kind[i] === SELECTION) for (const r of g.reads[i]) if (r >= g.count) {
        const target = map[r]!; const local = st.local[target]; const plan = st.template[target].selections?.get(local);
        for (const x of !plan || plan.occurrence === local ? [target] : plan.twins.map((t: number) => st.instanceMap[target][t])) read(x, map[i]!);
      }
      if (g.kind[i] !== CELL) continue;
      const cell = map[i]!; const { array, positions, steps, trims } = g.position[i]; const chain: number[] = [];
      let at = map[array]!;
      positions.forEach((p: number, x: number) => {
        if (at >= 0) (watch.get(at) ?? watch.set(at, new Set()).get(at)!).add(p + ':' + cell + ':' + (x + 1));
        const item = at >= 0 ? st.items[at]?.[p] : undefined;
        if (item === undefined) at = -1;
        else { let l = st.local[item]; for (const name of steps[x]) l = l < 0 ? -1 : (st.template[item].childByKey[l]?.get(name)?.[0] ?? -1); at = l < 0 ? -1 : st.instanceMap[item][l]; }
        chain.push(at);
      });
      if (at >= 0) read(at, cell);
      const holder = positions.length === 1 ? map[array]! : chain[positions.length - 2]!;
      if (trims && holder >= 0) read(holder, cell);
      if (!same(chain, st.chain[cell])) add('chain', [cell, chain, st.chain[cell]]);
      count('cells');
    }
  }
  if (!st.graph.hasRecursiveLayout) for (const id of ids) {
    const a = asSet(st.extReaders[id]), b = asSet(readers.get(id));
    if (!same(a, b)) add('extReaders' + (a.some((x) => !ids.has(x)) ? ' (reader of an ended row stays)' : ''), [id, a, b]);
    const w = new Set<string>(); for (const [p, list] of st.watch[id] ?? []) for (let i = 0; i < list.length; i += 2) w.add(p + ':' + list[i] + ':' + list[i + 1]);
    if (!same([...w].sort(), [...(watch.get(id) ?? [])].sort())) add('watch' + ([...w].some((x) => !ids.has(Number(x.split(':')[1]))) ? ' (cell of an ended row stays)' : ''), [id, [...w], [...(watch.get(id) ?? [])]]);
    count('readers', b.length);
  }
  // 3. Outputs, from the leaves up, without any kept key list.
  const src = st.extrasSrc.slice(), list = st.extrasList.slice();
  st.extrasSrc.fill(undefined); st.extrasList.fill(null);
  try {
    const order = [...ids].filter((id) => isField(st.kind[id]) && st.live[id]).sort((a, b) => st.depth[b] - st.depth[a]);
    for (const id of order) {
      const k = st.kind[id];
      if (k === LEAF && !st.formulaAt?.[id]) { const v = st.readAccepted[id](st, id, st.stored[st.slot[id]]); if (!Object.is(v, st.solved[id]) && !same(norm(v), norm(st.solved[id]))) add('leaf', [id, v, st.solved[id]]); count('leaves'); }
      if (k === OBJECT || k === ARRAY) {
        const v = buildOutput(st, id); count('containers');
        if (!same(norm(v), norm(st.solved[id]))) add('solved', [id, v, st.solved[id]]);
        if (st.twin[id] !== null && st.twin[id] !== undefined) { count('twins'); const t = JSON.stringify(st.twin[id]); if (t !== JSON.stringify(v)) add('twin', [id, t, v]); }
      }
      if (!same(norm(st.published[id]), norm(k === VIRTUAL ? readGroupValue(st, id) : st.solved[id]))) add('published', [id, norm(st.published[id]), norm(st.solved[id])]);
      if (k !== VIRTUAL && src[st.slot[id]] && src[st.slot[id]][0] === st.stored[st.slot[id]] && list[st.slot[id]] && st.extrasList[st.slot[id]] && !same(norm(list[st.slot[id]]), norm(st.extrasList[st.slot[id]]))) add('extrasList', [id, list[st.slot[id]], st.extrasList[st.slot[id]]]);
    }
    // 4. Readings and refs.
    const shadow = { ...es, readings: new Map(), sourcePairs: new Map(), assembled: new Map(), staleSources: new Set() };
    const shown = listSubtree(st, 0).filter((id) => st.live[id]); const refs = new Set<number>();
    for (const id of shown) {
      const ref = readRef(es, st, id); refs.add(ref);
      if (ref < 0) { add('live field without a ref', id); continue; }
      if (es.idOf.get(ref) !== id) add('idOf', [ref, es.idOf.get(ref), id]);
      const held = es.readings.get(ref); if (!held) { add('no reading', [id, ref]); continue; }
      const next = buildReading(shadow, st, id, ref); count('readings');
      const a: any = normReading(held), b: any = normReading(next);
      if (!same(a, b)) { const keys = Object.keys(b).filter((key) => !same(a[key], b[key])); add('reading ' + keys.join(), [id, keys.map((key) => [a[key], b[key]])]); }
      for (const key of ['edge', 'typedEdge', 'selections', 'conflict', 'hasTypeConflict']) if ((held as any)[key] !== (next as any)[key]) add('reading identity ' + key, [id]);
    }
    for (const ref of es.readings.keys()) if (!refs.has(ref)) add('reading of an ended field', ref);
    for (const m of ['sourcePairs', 'assembled', 'staleSources', 'interactions']) for (const ref of es[m].keys()) if (!refs.has(ref)) add(m + ' of an ended field', ref);
    const departed = new Set(es.departed); for (const ref of es.idOf.keys()) if (!refs.has(ref) && !departed.has(ref)) add('idOf of an ended field', ref);
    // 5. Values kept by hidden fields.
    if (es.inactive) {
      const s2 = { ...es, readings: new Map(), inactive: { owners: new Map(), entriesByPath: new Map() } };
      collectInactiveChanges(s2, st, { candidates: shown, departures: [], relocations: [], entering: 'arrival' } as any);
      const plain = (o: any) => [...o.owners].filter(([, v]: any) => v.entries.length).map(([ref, v]: any) => [ref, norm(v.entries)]).sort((a: any, b: any) => a[0] - b[0]);
      const a = plain(es.inactive), b = plain(s2.inactive); count('inactive owners', b.length);
      if (!same(a, b)) add('inactive entries', { held: a, rebuilt: b });
      const paths = (o: any) => [...o.entriesByPath].map(([p, e]: any) => [p, norm(e)]);
      if (!same(paths(es.inactive), paths(s2.inactive))) add('inactive entriesByPath', [paths(es.inactive), paths(s2.inactive)]);
    }
  } finally { src.forEach((v: any, i: number) => (st.extrasSrc[i] = v)); list.forEach((v: any, i: number) => (st.extrasList[i] = v)); }
  // 6. Every rule, condition, cell and layout decision runs again on the settled form: nothing may change.
  const entry = captureInputEntry(es), before = captureForm(es);
  const COLS = ['stored', 'solved', 'live', 'key', 'injectKey', 'items', 'members', 'chain', 'ownRows', 'unplaced', 'pos', 'parent'];
  const was = Object.fromEntries(COLS.map((c) => [c, st[c].slice()])), keys = st.key.map((k: any) => k?.slice());
  beginOperation(st);
  for (const id of ids) {
    const k = st.kind[id], g = st.template[id], l = st.local[id];
    if (k === CELL) markRebind(st, id, 1);
    if (k === CELL || k === FLAG || k === GATE || k === SELECTION || g.formula[l]) enqueue(st, id);
    if (g.injectionRules?.has(l)) st.work.handlerQueue.add(id);
    if ((k === OBJECT || k === ARRAY) && g.produced[l]) st.work.publishQueue.add(id);
    if (isField(k)) st.work.layoutQueue.add(id);
  }
  try {
    settle(st); count('settled again');
    if (st.live.length !== was.live.length) add('again: new occurrences', [was.live.length, st.live.length]);
    for (const c of COLS) was[c].forEach((v: any, id: number) => {
      if (c === 'key' && !st.live[id] && st.kind[id] === LEAF) return;
      const now = st[c][id], old = c === 'key' ? keys[id] : v;
      if (now !== old && !same(norm(now), norm(old))) add('again: ' + c + ' kind ' + st.kind[id] + (ids.has(id) ? '' : ' ended') + (c === 'solved' && !st.live[id] ? ' hidden' : ''), [id, st.template[id].pointer?.[st.local[id]], norm(old), norm(now)]);
    });
  } catch (e: any) { add('again: threw ' + String(e?.message).slice(0, 80), String(e?.stack).slice(0, 400)); }
  discardInput(es, entry); st.previousOriginals = st.injections = undefined;
  const left = listFormDifferences(es, before, same); if (left.length) add('again: not undone ' + left.map((d) => d.replace(/\[\d+\]/g, '[]')).filter((d, i, a) => a.indexOf(d) === i).join(), left.slice(0, 5));
  return out;
};
