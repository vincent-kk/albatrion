// Debug check of the default fill's rule claims L1 and L2 (default-fill brief, step 1). Removed with its call sites.
import { appendFileSync } from 'node:fs';

import type { Form } from '../../../../types/form';
import { readPath } from '../../../../utils/address/readPath';
import type { FillState } from '../types/fillState';
import { readCandidacy } from '../utils/readCandidacy';
import { selectReadyDefault } from './selectReadyDefault';

/** Whether the check runs. */
export const CHECK_FILL = true;

const LOG =
  '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/out-fill/check.log';
let checked = 0;
let flushed = 0;
let hooked = false;
let maintainedChecks = 0;

function flush() {
  if (checked === flushed) return;
  appendFileSync(LOG, `count ${process.pid} ${checked - flushed} m ${maintainedChecks}\n`);
  maintainedChecks = 0;
  flushed = checked;
}

function where(): string {
  const w = Reflect.get(globalThis, '__vitest_worker__') as
    | { current?: { name?: string; file?: { name?: string } } }
    | undefined;
  const t = w?.current;
  return t
    ? `test=${JSON.stringify(t.file?.name ?? '')}::${JSON.stringify(t.name ?? '')}`
    : `argv=${JSON.stringify(process.argv.slice(1))}`;
}

/** Reach sets (paths of length at least 1) of every node of a relation given by positions; null rows are absent nodes. */
function reachBits(edges: (number[] | null)[]): Uint32Array[] {
  const n = edges.length;
  const W = (n + 31) >>> 5;
  const order = new Int32Array(n).fill(-1);
  const low = new Int32Array(n);
  const group = new Int32Array(n).fill(-1);
  const onStack = new Uint8Array(n);
  const stack: number[] = [];
  const bits: Uint32Array[] = [];
  let counter = 0;
  const strong = (v: number) => {
    order[v] = low[v] = counter++;
    stack.push(v);
    onStack[v] = 1;
    for (const w of edges[v]!) {
      if (order[w] < 0) {
        strong(w);
        low[v] = Math.min(low[v], low[w]);
      } else if (onStack[w]) low[v] = Math.min(low[v], order[w]);
    }
    if (low[v] !== order[v]) return;
    const g = bits.length;
    const members: number[] = [];
    let w: number;
    do {
      w = stack.pop()!;
      onStack[w] = 0;
      group[w] = g;
      members.push(w);
    } while (w !== v);
    const b = new Uint32Array(W);
    if (members.length > 1)
      for (const x of members) b[x >>> 5] |= 1 << (x & 31);
    for (const x of members)
      for (const y of edges[x]!) {
        b[y >>> 5] |= 1 << (y & 31);
        if (group[y] !== g) {
          const o = bits[group[y]];
          for (let i = 0; i < W; i++) b[i] |= o[i];
        }
      }
    bits.push(b);
  };
  for (let v = 0; v < n; v++) if (edges[v] && order[v] < 0) strong(v);
  return Array.from({ length: n }, (_, v) =>
    edges[v] ? bits[group[v]] : new Uint32Array(W),
  );
}

const has = (b: Uint32Array, i: number) => (b[i >>> 5] >>> (i & 31)) & 1;

/**
 * L1: the relation after the contraction (removal of P[pick]) has the same reachability among the remaining fields
 * as the relation before it; hence the same groups without the filled field and the same group reachability.
 * @returns The reach sets of the relation before the removal, for L2.
 */
export function checkContraction(
  form: Form,
  P: number[],
  pick: number,
  before: number[][],
  direct: Map<number, number[]>,
  at: Map<number, number>,
): Uint32Array[] {
  const r0 = reachBits(before);
  const after: (number[] | null)[] = P.map((p, i) =>
    i === pick ? null : direct.get(p)!.map((q) => at.get(q) ?? -1),
  );
  const missing = after.some((row) => row?.includes(-1));
  const r1 = missing ? [] : reachBits(after);
  const bad: string[] = [];
  if (missing) bad.push('edge to a field outside P');
  else
    for (let u = 0; u < P.length && bad.length < 5; u++) {
      if (u === pick) continue;
      for (let v = 0; v < P.length; v++) {
        if (v === pick || v === u) continue;
        if (has(r0[u], v) !== has(r1[u], v))
          bad.push(
            `${readPath(form, P[u])}->${readPath(form, P[v])} before=${has(r0[u], v)} after=${has(r1[u], v)}`,
          );
      }
    }
  if (bad.length)
    appendFileSync(
      LOG,
      `FAIL L1 op=${form.operation} fill=${readPath(form, P[pick])} P=${JSON.stringify(P.map((p) => readPath(form, p)))} ${bad.join(' ; ')} ${where()}\n`,
    );
  return r0;
}

/**
 * L2: after the fill of P[pick] and its Solve, a field of the old P whose candidacy changed is the filled field or
 * reaches it in the relation before the removal.
 */
export function checkCandidacy(
  form: Form,
  P: number[],
  pick: number,
  candidate: boolean[],
  r0: Uint32Array[],
  readCandidate: (id: number) => boolean,
) {
  const bad: string[] = [];
  for (let u = 0; u < P.length; u++) {
    const now = readCandidate(P[u]);
    if (now === candidate[u] || u === pick || has(r0[u], pick)) continue;
    bad.push(`${readPath(form, P[u])} ${candidate[u]}->${now}`);
  }
  if (bad.length)
    appendFileSync(
      LOG,
      `FAIL L2 op=${form.operation} fill=${readPath(form, P[pick])} P=${JSON.stringify(P.map((p) => readPath(form, p)))} ${bad.join(' ; ')} ${where()}\n`,
    );
  checked++;
  if (!hooked) {
    hooked = true;
    process.on('exit', flush);
  }
  flush();
}

/**
 * Step 2: the maintained state against the full recomputation of the present code: P, the candidate flags, the
 * selected candidate, the groups, the group candidate counts and readiness.
 * @returns The fresh P, the selected field's index in it, the fresh edges and flags, for the L1 and L2 checks.
 */
export function checkMaintained(
  form: Form,
  state: FillState,
  pending: number[],
  op: number,
  pick: number,
): { P: number[]; at: Map<number, number>; pick: number; edges: number[][]; candidate: boolean[] } | null {
  const P = pending.filter(
    (id) => form.markedAt[id] !== op && form.appearedAt[id] === op,
  );
  const alive = state.fields.filter((id) => state.inP.has(id));
  const bad: string[] = [];
  const at = new Map<number, number>();
  P.forEach((id, i) => at.set(id, i));
  if (P.length !== alive.length || P.some((id, i) => alive[i] !== id)) {
    bad.push(`P fresh=${P.length} kept=${alive.length}`);
  }
  const candidate = P.map((id) => readCandidacy(form, id));
  const edges = P.map((p) => (state.direct.get(p) ?? []).map((q) => at.get(q) ?? -1));
  if (!bad.length && edges.some((row) => row.includes(-1))) bad.push('edge outside P');
  let fresh = -1;
  if (!bad.length) {
    const pos = P.map((id) => state.at.get(id)!);
    P.forEach((id, i) => {
      if (candidate[i] !== state.candidate[pos[i]]) bad.push(`flag ${readPath(form, id)}`);
    });
    fresh = selectReadyDefault(form, P, candidate, edges);
    if (fresh < 0 || P[fresh] !== state.fields[pick])
      bad.push(`pick fresh=${fresh < 0 ? '-' : readPath(form, P[fresh])} kept=${readPath(form, state.fields[pick])}`);
    const r = reachBits(edges);
    const hasCount = new Map<number, number>();
    for (let i = 0; i < P.length && bad.length < 5; i++) {
      const gi = state.group[pos[i]];
      if (candidate[i]) hasCount.set(gi, (hasCount.get(gi) ?? 0) + 1);
      let readyFresh = candidate[i];
      for (let j = 0; j < P.length; j++) {
        if (j === i) continue;
        const same = has(r[i], j) === 1 && has(r[j], i) === 1;
        if (same !== (gi === state.group[pos[j]])) bad.push(`group ${readPath(form, P[i])} ${readPath(form, P[j])}`);
        if (!same && candidate[j] && has(r[i], j)) readyFresh = false;
      }
      if (candidate[i] && readyFresh !== (state.count[gi] === 0))
        bad.push(`ready ${readPath(form, P[i])} fresh=${readyFresh}`);
    }
    for (const [g, k] of hasCount) if (state.has[g] !== k) bad.push(`has g=${g} ${state.has[g]} vs ${k}`);
    if (state.candidates !== candidate.filter(Boolean).length) bad.push('candidates');
  }
  maintainedChecks++;
  if (bad.length) {
    appendFileSync(
      LOG,
      `FAIL M op=${form.operation} fill=${readPath(form, state.fields[pick])} ${bad.slice(0, 5).join(' ; ')} ${where()}\n`,
    );
    return null;
  }
  return { P, at, pick: P.indexOf(state.fields[pick]), edges, candidate };
}
