import type { FieldPath } from '../../../../types/address';
import type { SolveInput } from '../../../../types/solve';
import type { FieldSource } from '../../../../types/sourceState';
import { SlotBindings } from '../../../../utils/sources/SlotBindings';

/**
 * Resolve the previous binding in the same store unless a nearer overlay shadows it.
 * @param input - Working Solve inputs and the preceding checkpoint
 * @param path - Current typed field address
 * @param template - Blueprint route requesting the source
 * @param parentSlot - Stable coordinate of the requesting parent
 * @returns Installed binding from the preceding checkpoint, when current
 */
export function readCheckpointSource(
  input: SolveInput,
  path: FieldPath,
  template: FieldSource['template'],
  parentSlot: string,
): FieldSource | undefined {
  const seed = input.canonicalBindings;
  const previous = seed?.previous;
  if (!seed || !(previous?.instancesBySlot instanceof SlotBindings)) return undefined;
  const slot = input.resolveSourceSlot(path, template, parentSlot);
  return seed.edits.has(slot)
    ? seed.edits.get(slot)
    : previous.instancesBySlot.readSource(slot);
}
