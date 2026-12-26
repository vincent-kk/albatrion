import {
  GUARD_CONDITION_KEY,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/conditions';

import type {
  EdgeInput,
  GateInput,
} from '../../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../../types/compileUnit';

/**
 * Index a validator's source reads separately from produced-output reads.
 * @param unit - Unit holding the host and its condition.
 * @param gate - Authored condition.
 * @param host - Host's local occurrence.
 * @param rawTarget - Exact type-selecting read, or -1.
 * @param reads - Authored read coordinates with -1 for a name without a field.
 * @param id - Condition occurrence to wake.
 * @returns Candidate layouts when the guard reads a whole stored host.
 */
export function bindGuardSource(
  unit: CompileUnit,
  { condition }: GateInput,
  host: number,
  rawTarget: number,
  reads: readonly number[],
  id: number,
): readonly EdgeInput[] | undefined {
  if (!(GUARD_CONDITION_KEY in condition)) return undefined;
  const { graph } = unit;
  const slot = graph.slot[host];
  if (condition.names !== undefined) {
    if (reads.includes(-1)) register((graph.rawReaders ??= new Map()), slot, id);
    return undefined;
  }
  if (rawTarget !== host) return undefined;
  register((graph.storedHostReaders ??= new Map()), slot, id);
  let root = unit;
  while (root.parent) root = root.parent;
  root.graph.hasStoredHostReaders = true;
  return unit.selectionCandidates?.get(slot) ?? [unit.drafts[host].edge];
}

/** Register the reader at the slot that invalidates its fact. */
function register(
  index: Map<number, number[]>,
  slot: number,
  id: number,
): void {
  const readers = index.get(slot);
  if (readers) readers.push(id);
  else index.set(slot, [id]);
}
