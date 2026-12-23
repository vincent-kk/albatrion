import type { FormReading } from '../../../../structures/state/types/formReading';
import type { Graph } from '../../../../structures/graph/types/graph';
import type { RecursiveRead } from '../../../../structures/graph/types/recursiveRead';
import { readOccurrenceBinding } from '../../../../structures/state/utils/address/readOccurrenceBinding';
import { journalWrite } from '../journal/journalWrite';
import { readOutput } from '../../../../structures/state/utils/readings/readOutput';
import { updateSubscriptions } from './readRecursiveConsumed/utils/updateSubscriptions';

/**
 * Read and rebind an occurrence's dynamic arguments, moving reverse subscribers only when necessary (MODEL 82, 212).
 * @param state - The working occurrence tree and operation journal.
 * @param id - The reading rule occurrence.
 * @param bindings - Arguments whose suppliers traverse a recursive binding.
 * @param template - The equation's compiled template.
 * @param local - The equation's coordinate in that template.
 * @returns The consumed outputs in rule argument order.
 */
export function readRecursiveConsumed(bindings: ReadonlyMap<number, RecursiveRead>, state: FormReading, id: number, template: Graph, local: number): unknown[] {
  const reads = template.reads[local];
  const map = state.instanceMap[id];
  const before = readAnchors(reads, map, template.count);
  let moved = false;
  const values = reads.map((index) => {
    const binding = bindings.get(index - template.count);
    if (!binding) return readOutput(state, map[index]);
    const { target, anchor } = readOccurrenceBinding(state, map, binding);
    if (anchor !== map[index]) {
      journalWrite(state, map, index, map[index]);
      map[index] = anchor;
      moved = true;
    }
    return target === undefined ? undefined : readOutput(state, target);
  });
  if (moved) updateSubscriptions(state, id, before, readAnchors(reads, map, template.count));
  return values;
}

/** Read the distinct targets of static and dynamic external arguments. */
function readAnchors(reads: readonly number[], map: readonly number[], count: number): Set<number> {
  return new Set(reads.filter((index) => index >= count).map((index) => map[index]));
}
