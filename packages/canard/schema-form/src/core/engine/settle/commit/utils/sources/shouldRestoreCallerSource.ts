import type { CommitInput } from '../../../types/commit';
import type { FieldSource } from '../../../types/sourceState';

/**
 * Select the caller-source restoration policy for an inactive slot.
 * @param input - Chosen complete checkpoint and entry baseline
 * @param source - Binding that may have been modified by a reaction
 * @returns Whether to restore the caller's source portion at this slot
 */
export function shouldRestoreCallerSource(
  input: Extract<CommitInput, { kind: 'solved' }>,
  source: FieldSource,
): boolean {
  const { instance, slot } = source;
  return (
    input.completedLiveSlots.has(slot) &&
    (instance === undefined ||
      (!input.baseline.fields.has(instance) &&
        !input.solved.fields.has(instance)))
  );
}
