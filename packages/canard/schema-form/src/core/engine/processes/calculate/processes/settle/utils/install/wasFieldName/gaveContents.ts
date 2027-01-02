import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { appliesFromAbove } from '../../../../../structures/state/utils/readings/appliesFromAbove';

/**
 * Tell whether a declaration in effect as the wave started made an address an object or a list. An address of several types has a layout for
 * each of them, also for one that only a piece without effect declares.
 * @param state - The state; the snapshot has the form the rules of the wave read.
 * @param id - The layout of the container.
 * @returns False where the names or the rows of the layout were nobody's then.
 */
export function gaveContents(state: State, id: number): boolean {
  const plan = state.selectionAt[id];
  const kind = state.kind[id];
  if (!plan || (kind !== ARRAY && kind !== OBJECT)) return true;
  const instance = state.instanceMap[id];
  return plan.contributions.some((contribution) => {
    const { children, kinds } = contribution.input;
    const hasContents =
      kind === ARRAY
        ? (children?.hasRows ?? kinds?.names.includes('array'))
        : (children?.hasNames ?? kinds?.names.includes('object'));
    return (
      hasContents === true && appliesFromAbove(state.snapshot, instance, contribution)
    );
  });
}
