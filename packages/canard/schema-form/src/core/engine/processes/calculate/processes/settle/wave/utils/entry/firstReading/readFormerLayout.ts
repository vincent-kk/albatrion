import { isField } from '../../../../../../structures/graph/utils/isField';
import type { State } from '../../../../../../structures/state/types/state';

/**
 * Read what a row showed or decided before the input: the snapshot still holds it, also for a row the input ended.
 * @param state - The state with the input installed and not published.
 * @param id - A field, a selection or a condition of the row.
 * @returns The liveness of a field, the chosen facts of a selection, the decision of a condition.
 */
export function readFormerLayout(
  { kind, snapshot }: State,
  id: number,
): unknown {
  return isField(kind[id]) ? snapshot.live[id] : snapshot.solved[id];
}
