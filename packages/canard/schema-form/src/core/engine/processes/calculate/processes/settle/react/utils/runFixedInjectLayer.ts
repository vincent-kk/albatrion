import {
  OPERATION_REPORT_BUDGET,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import {
  ADMISSION_REFUSED_KEY,
} from '@/schema-form/core/engine/processes/calculate/structures/graph/constants/admission';

import {
  BUDGET_CAUSE_LINEAGE,
} from '@/schema-form/core/engine/processes/calculate/structures/state/constants/reportSource';

import type { State } from '../../../../structures/state/types/state';
import type { InjectionRule } from '../../../../structures/state/types/injectionState';
import type { BoundReactionRequest } from '../../../../structures/state/types/reactionLineage';
import { compareNumberLists } from '../../../../../../foundations/utils/compute/compareNumberLists';
import { readAtPath } from '../../../../structures/state/utils/address/readAtPath';
import { readRecursiveLayoutKey } from '../../../../structures/state/utils/address/readRecursiveLayoutKey';
import { readTypedPath } from '../../../../structures/state/utils/address/readTypedPath';
import { admitReactionLayer } from '../../utils/budget/admitReactionLayer';
import { formatPath } from '../../../../structures/state/utils/address/formatPath';
import { readRefusedParticipants } from '../../utils/budget/readRefusedParticipants';
import { BudgetError } from '../../utils/errors/BudgetError';
import { readSelectedHandler } from '../../utils/selections/readSelectedHandler';
import { applyFixedWrites } from './runInjectLayer/applyFixedWrites';
import { invokeFixedHandler } from './runInjectLayer/invokeFixedHandler';
import { readLayerProjection } from './runInjectLayer/readLayerProjection';
import { selectFiring } from './runInjectLayer/selectFiring';
import { solveAgain } from './solveAgain';

/** One selected request and its callback, ordered together. */
type Firing = BoundReactionRequest & {
  /** The declaration attached at this occurrence. */
  readonly rule: InjectionRule;
  /** The enclosing array positions, outermost first. */
  readonly positions: readonly number[];
  /** The preorder key used when declaration and position agree. */
  readonly layout: readonly number[];
};

/**
 * Advance the observation, admit one fixed-route injection layer, invoke it and install its writes.
 * @param state - The state at the injection barrier.
 * @param propagate - The following Solve, required only after effective writes.
 * @returns True when another default and injection barrier is needed.
 */
export function runFixedInjectLayer(state: State, propagate: (state: State) => void): boolean {
  const injectionState = state.injections!;
  const output = readLayerProjection(state);
  const paths = new Map<number, ReturnType<typeof readTypedPath>>();
  const owners = selectFiring(state, (id) => {
    const path = readTypedPath(state, id);
    paths.set(id, path);
    return readAtPath(output, path);
  });
  const layer = state.layer++;
  if (!owners.length) return false;
  const firing: Firing[] = [];
  for (const owner of owners) {
    const path = paths.get(owner)!;
    const positions = path.filter((step): step is number => typeof step === 'number');
    const layout = readRecursiveLayoutKey(state, owner);
    const rule = readSelectedHandler(state, owner);
    if (rule) firing.push({ owner, rule, ...rule.declaration, rank: rule.rank, path, positions, layout, inherited: injectionState.ancestry.get(owner) });
  }
  firing.sort((left, right) =>
    left.rank - right.rank ||
    compareNumberLists(left.positions, right.positions) ||
    compareNumberLists(left.layout, right.layout),
  );
  const admission = admitReactionLayer(injectionState.ledger, firing, layer);
  if (ADMISSION_REFUSED_KEY in admission) {
    const participants = readRefusedParticipants(admission.refused, formatPath);
    state.error = participants;
    injectionState.budget = { kind: OPERATION_REPORT_BUDGET, phase: 'inject', cause: BUDGET_CAUSE_LINEAGE, iterations: 64, participants };
    throw new BudgetError();
  }
  const writes = firing.flatMap((request, index) => invokeFixedHandler(state, request, request.rule, admission.charges[index], output));
  state.revision++;
  if (!applyFixedWrites(state, output, writes)) return false;
  solveAgain(state, propagate);
  injectionState.solveAncestry = undefined;
  return !state.recursiveInputRefusal;
}
