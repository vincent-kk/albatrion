import type { Graph } from '../../../../structures/graph/types/graph';
import type { RecursiveRead } from '../../../../structures/graph/types/recursiveRead';
import type { FormReading } from '../../../../structures/state/types/formReading';
import { readOccurrenceBinding } from '../../../../structures/state/utils/address/readOccurrenceBinding';
import { journalCall } from '../journal/journalCall';
import { readConsumed } from './readConsumed';
import { updateSubscriptions } from './readRecursiveConsumed/utils/updateSubscriptions';
import { readShownFact } from './selection/readShownFact';

/**
 * Read the arguments of an expression as `readConsumed` does, and move its registrations where a level that opened or
 * closed gives an argument another supplier.
 * @param bindings - Arguments whose suppliers traverse a recursive binding.
 * @param isSelected - Whether a selection chooses the formula.
 * @param state - The working occurrence tree and operation journal.
 * @param id - The reading rule occurrence.
 * @param graph - The equation's compiled template.
 * @param local - The equation's coordinate in that template.
 * @returns The ordered facts of `readConsumed`.
 */
export function readRecursiveConsumed(
  bindings: ReadonlyMap<number, RecursiveRead>,
  isSelected: boolean,
  state: FormReading,
  id: number,
  graph: Graph,
  local: number,
): unknown[] {
  const reads = graph.reads[local];
  const map = state.instanceMap[id];
  const before = readAnchors(reads, map, graph.count);
  let moved = false;
  const facts = readConsumed(isSelected, state, id, graph, local, (index) => {
    const binding = bindings.get(index - graph.count);
    if (!binding) return readShownFact(state, map[index]);
    const { target, anchor } = readOccurrenceBinding(state, map, binding);
    if (anchor !== map[index]) {
      const former = map[index];
      journalCall(state, () => {
        map[index] = former;
      });
      map[index] = anchor;
      moved = true;
    }
    return target === undefined ? undefined : readShownFact(state, target);
  });
  if (moved)
    updateSubscriptions(
      state,
      id,
      before,
      readAnchors(reads, map, graph.count),
    );
  return facts;
}

/** Read the distinct targets of static and dynamic external arguments. */
function readAnchors(
  reads: readonly number[],
  map: readonly number[],
  count: number,
): Set<number> {
  return new Set(
    reads.filter((index) => index >= count).map((index) => map[index]),
  );
}
