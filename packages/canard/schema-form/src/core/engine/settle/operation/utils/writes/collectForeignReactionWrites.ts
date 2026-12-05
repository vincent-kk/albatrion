import type { InstanceId } from '../../../types/address';
import type { AppliedWrite } from '../../../types/writeStep';
import { recordAddressedWrite } from './recordAddressedWrite';

/**
 * Keep applied reaction scopes whose rule owner is a different field.
 * @param writes - Installed writes of a completed default or injection layer.
 * @param emitter - Instance of the field that received the direct input write.
 * @param previous - Scopes collected from earlier applied layers, if any.
 * @returns The updated scopes, with no allocation for same-field reactions.
 */
export function collectForeignReactionWrites(
  writes: readonly AppliedWrite[],
  emitter: InstanceId,
  previous?: Map<string, boolean>,
): Map<string, boolean> | undefined {
  let scopes = previous;
  for (const { path, suppliedValue, write } of writes)
    if (
      write.origin.kind !== 'caller' &&
      write.origin.rule.instance !== emitter
    )
      recordAddressedWrite(
        (scopes ??= new Map()),
        path,
        suppliedValue,
        write.mode,
      );
  return scopes;
}
