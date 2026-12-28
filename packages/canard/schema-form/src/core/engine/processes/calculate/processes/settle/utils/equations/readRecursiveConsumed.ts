import { LEAF } from '../../../../structures/graph/constants/occurrenceKinds';
import type { FormReading } from '../../../../structures/state/types/formReading';
import type { Graph } from '../../../../structures/graph/types/graph';
import type { RecursiveRead } from '../../../../structures/graph/types/recursiveRead';
import { readOccurrenceBinding } from '../../../../structures/state/utils/address/readOccurrenceBinding';
import { readSelection } from '../../../../structures/state/utils/selections/readSelection';
import { journalCall } from '../journal/journalCall';
import { readShownFact } from './selection/readShownFact';
import { updateSubscriptions } from './readRecursiveConsumed/utils/updateSubscriptions';

/**
 * Read and rebind an occurrence's dynamic arguments, moving reverse subscribers only when necessary.
 * @param state - The working occurrence tree and operation journal.
 * @param id - The reading rule occurrence.
 * @param bindings - Arguments whose suppliers traverse a recursive binding.
 * @param template - The equation's compiled template.
 * @param local - The equation's coordinate in that template.
 * @returns The consumed outputs in rule argument order, after the expression of a formula (`readConsumed`).
 */
export function readRecursiveConsumed(bindings: ReadonlyMap<number, RecursiveRead>, state: FormReading, id: number, template: Graph, local: number): unknown[] {
  const all = template.reads[local];
  const selected = template.kind[local] === LEAF && template.selections?.has(local)
    ? readSelection(state, id)
    : undefined;
  const derived = selected?.derived;
  const reads = derived?.reads ?? all;
  const map = state.instanceMap[id];
  const before = readAnchors(all, map, template.count);
  let moved = false;
  const site = derived?.expression ?? template.formulaSites[local];
  const values = (selected?.watch ? [...reads, ...selected.watch] : reads).map((index) => {
    const binding = bindings.get(index - template.count);
    if (!binding) return readShownFact(state, map[index], map.gateSuppliers?.get(index));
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
  if (moved) updateSubscriptions(state, id, before, readAnchors(all, map, template.count));
  return site ? [site, ...values] : values;
}

/** Read the distinct targets of static and dynamic external arguments. */
function readAnchors(reads: readonly number[], map: readonly number[], count: number): Set<number> {
  return new Set(reads.filter((index) => index >= count).map((index) => map[index]));
}
