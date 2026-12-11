import { EMPTY_LIST } from '../../../../constants/empty';
import type { Form } from '../../../../types/form';
import { compareMergeOrder } from '../../compareMergeOrder';
import type { FillState } from '../types/fillState';
import { collectGateStart } from './collectGateStart';
import { linkWaits } from './linkWaits';
import { readCandidacy } from './readCandidacy';
import { groupWaits } from './readiness/groupWaits';
import { reachMembers } from './reachMembers';

/**
 * Builds the fill's state for P after it grew: the waiting relation, the merge order, the candidate flags, the
 * groups and the ready candidates.
 * @param form - The mounted form; read only.
 * @param fields - The fields of P, in pending order.
 * @returns The new state; it replaces the previous one.
 */
export function buildFillState(form: Form, fields: number[]): FillState {
  const n = fields.length;
  const at = new Map<number, number>();
  const inP = new Set<number>();
  for (let v = 0; v < n; v++) (at.set(fields[v], v), inP.add(fields[v]));
  const direct = new Map<number, readonly number[]>();
  const into = new Map<number, Set<number>>();
  for (const p of fields)
    linkWaits(direct, into, p, reachMembers(form, inP, collectGateStart(form, p, true), p));
  const order = new Int32Array(n);
  const sorted = fields
    .map((_, v) => v)
    .sort((a, b) => compareMergeOrder(form, fields[a], fields[b]));
  for (let k = 0; k < n; k++) order[sorted[k]] = k;
  const candidate = fields.map((id) => readCandidacy(form, id));
  const state: FillState = {
    fields,
    at,
    inP,
    direct,
    into,
    candidate,
    group: new Int32Array(n).fill(-1),
    memberAt: new Int32Array(n),
    memberEnd: new Int32Array(n),
    pred: [],
    has: new Int32Array(n),
    active: new Uint8Array(n),
    count: new Int32Array(n),
    order,
    ready: [],
    seenAt: new Int32Array(n),
    candidates: candidate.filter(Boolean).length,
    walk: 0,
  };
  groupWaits(
    state,
    fields.map((p) => direct.get(p)?.map((q) => at.get(q)!) ?? EMPTY_LIST),
  );
  return state;
}
