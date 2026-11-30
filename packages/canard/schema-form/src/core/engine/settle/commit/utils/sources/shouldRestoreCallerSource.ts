import type { CommitInput } from '../../../types/commit';
import type { FieldSource } from '../../../types/sourceState';

/**
 * Restore the caller source of a slot live only in an intervening completed solution.
 * @param input - Chosen complete checkpoint and entry baseline
 * @param source - Binding that may have been modified by a reaction
 * @returns Whether the completed liveness history authorizes restoration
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
