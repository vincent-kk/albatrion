import { RankedIndexHeap } from '@winglet/common-utils/lib';

import { EMPTY_LIST } from '../../../../../../structures/state/constants/empty';
import type { State } from '../../../../../../structures/state/types/state';
import type { FillState } from '../types/fillState';
import { collectGateStart } from './collectGateStart';
import { linkWaits } from './linkWaits';
import { readCandidacy } from './readCandidacy';
import { groupWaits } from './readiness/groupWaits';
import { reachMembers } from './reachMembers';
import { sortIndicesByMergeOrder } from '../../sortIndicesByMergeOrder';

/**
 * Builds the fill's state for P after it grew: the waiting relation, the merge order, the candidate flags, the
 * groups and the ready candidates.
 * @param state - The mounted state; read only.
 * @param fields - The fields of P, in pending order.
 * @returns The new state; it replaces the previous one.
 */
export function buildFillState(state: State, fields: number[]): FillState {
  const fieldCount = fields.length;
  const at = new Map<number, number>();
  const unfilledFields = new Set<number>();
  for (let index = 0; index < fieldCount; index++) (at.set(fields[index], index), unfilledFields.add(fields[index]));
  const direct = new Map<number, readonly number[]>();
  const into = new Map<number, Set<number>>();
  if (state.graph.hasWaitingGates)
    for (const field of fields)
      linkWaits(direct, into, field, reachMembers(state, unfilledFields, collectGateStart(state, field, true), field));
  const order = new Int32Array(fieldCount);
  const sorted = sortIndicesByMergeOrder(state, fields);
  for (let index = 0; index < fieldCount; index++) order[sorted[index]] = index;
  const candidate = fields.map((id) => readCandidacy(state, id));
  const fillState: FillState = {
    fields,
    at,
    unfilledFields,
    direct,
    into,
    candidate,
    group: new Int32Array(fieldCount).fill(-1),
    memberAt: new Int32Array(fieldCount),
    memberEnd: new Int32Array(fieldCount),
    predecessorGroups: [],
    has: new Int32Array(fieldCount),
    active: new Uint8Array(fieldCount),
    count: new Int32Array(fieldCount),
    ready: new RankedIndexHeap(order),
    seenAt: new Int32Array(fieldCount),
    candidates: candidate.filter(Boolean).length,
    walk: 0,
  };
  groupWaits(
    fillState,
    fields.map((field) => direct.get(field)?.map((waitedField) => at.get(waitedField)!) ?? EMPTY_LIST),
  );
  return fillState;
}
