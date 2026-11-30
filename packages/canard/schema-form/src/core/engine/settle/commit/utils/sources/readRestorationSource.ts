import type { CommitInput } from '../../../types/commit';
import type { FieldSource } from '../../../types/sourceState';
import { readPositionBinding } from '../../../utils/sources/readPositionBinding';

/**
 * Read the caller portion for a slot, including input whose fold is first assigned in a middle solution.
 * @param input - Original source snapshot and final selected position bindings.
 * @param source - Working source whose contents the commit restores.
 * @returns The caller's source at this binding, with any unbound caller input addressed to its receiving fold.
 */
export function readRestorationSource(
  input: Extract<CommitInput, { kind: 'solved' }>,
  source: FieldSource,
): FieldSource | undefined {
  let current: FieldSource | undefined = source;
  while (current?.parentSlot !== undefined) {
    const index = current.path.at(-1);
    const parent = input.callerSources.get(current.parentSlot);
    if (current.isCurrentItemFold && typeof index === 'number' && parent) {
      const binding = readPositionBinding(
        input.callerSources,
        input.blueprint.nodes[parent.template],
        parent,
        index,
      );
      if (binding?.source.unboundItem) {
        const suffix = source.slot.slice(current.slot.length);
        const before = input.callerSources.get(binding.source.slot + suffix);
        if (before)
          return {
            ...before,
            slot: source.slot,
            template: source.template,
            parentSlot: source.parentSlot,
          };
      }
    }
    current = input.sources.get(current.parentSlot);
  }
  return input.callerSources.get(source.slot);
}
