import type { SolveInput } from '../../../../types/solve';
import type { FieldSource } from '../../../../types/sourceState';
import { SlotBindings } from '../../../../utils/sources/SlotBindings';

/**
 * Resolve the previous binding in the same store unless a nearer overlay shadows it.
 * @param input - Working Solve inputs and the preceding checkpoint
 * @param slot - Typed slot already resolved by the requesting projector
 * @returns Installed binding from the preceding checkpoint, when current
 */
export function readCheckpointSource(
  input: SolveInput,
  slot: string,
): FieldSource | undefined {
  const seed = input.canonicalBindings;
  const previous = seed?.previous;
  if (!seed || !(previous?.instancesBySlot instanceof SlotBindings)) return undefined;
  if (seed.edits.has(slot)) return seed.edits.get(slot);
  if (seed.installedEdits?.has(slot)) return seed.installedEdits.get(slot);
  return previous.instancesBySlot.readSource(slot);
}
