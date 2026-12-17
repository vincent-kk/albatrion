import { isSameValueZero } from '@winglet/common-utils/lib';

import { LOOP_BUDGET } from '../../constants/loopBudget';
import type { BudgetDeclaration } from '../../../../structures/state/types/budgetParticipant';
import type { State } from '../../../../structures/state/types/state';
import { tuplesAgree } from './tuplesAgree';

/** A run's retained counts, comparison tuples and declarations at its charge boundary. */
export interface LoopCharges {
  /** Each member's latest admitted input tuple. */
  readonly tuples: (unknown[] | undefined)[];
  /** Counts by index in the component. */
  readonly counts: number[];
  /** The bound declaration at each member's latest attempted charge. Empty only before any charge. */
  readonly declarations: (BudgetDeclaration | undefined)[];
}

/**
 * Charges a loop member for the facts it consumed (MODEL 224): its first tuple in the run and each tuple that does
 * not agree with its latest charged binding and tuple. A restart keeps counts and charged tuples.
 * @param state - The state supplying the declaration currently bound to this occurrence.
 * @param id - The member's occurrence.
 * @param charges - Updated when this tuple reaches a charge boundary.
 * @param left - The member's index in the run.
 * @param right - The facts the member consumes now, in read order.
 * @returns False when this charge exceeds the loop budget (the run exhausts), true otherwise.
 * @throws When an equation did not bind a declaration coordinate or explicitly declare it has no authored rule.
 */
export function chargeTuple(
  state: State,
  id: number,
  { tuples, counts, declarations }: LoopCharges,
  left: number,
  right: unknown[],
): boolean {
  const graph = state.template[id];
  const local = state.local[id];
  const declaration = graph.equationDeclarations?.get(local)?.(state, id);
  if (declaration === null) return true;
  if (!declaration?.schemaPath || !declaration.kind)
    throw new Error('Loop charge has no bound declaration at ' + JSON.stringify(graph.pointer[local]));
  if (declarations[left] === declaration && tuples[left] !== undefined && tuplesAgree(right, tuples[left]!, isSameValueZero))
    return true;
  declarations[left] = declaration;
  if (++counts[left] > LOOP_BUDGET) return false;
  tuples[left] = right;
  return true;
}
