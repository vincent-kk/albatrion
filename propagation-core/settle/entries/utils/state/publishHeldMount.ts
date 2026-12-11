import type { FieldNodeRecord } from '../../../../record';
import { FieldNodeWriteKind } from '../../../../types/value';
import { publishOperationOutcome } from '../../../publish';
import type { EngineBinding } from '../../types/engineBinding';

/**
 * Publish a root's held mount alone (the mount entry of a root without a state).
 * @param state - The root's binding; its held mount is cleared.
 * @param root - The root record.
 */
export function publishHeldMount<Self extends FieldNodeRecord<Self>>(state: EngineBinding<Self>, root: Self): void {
  const held = state.heldMount;
  if (!held) return;
  state.heldMount = undefined;
  publishOperationOutcome(root, state.engine, held.input, held.outcome, state.binding, FieldNodeWriteKind.Load);
}
