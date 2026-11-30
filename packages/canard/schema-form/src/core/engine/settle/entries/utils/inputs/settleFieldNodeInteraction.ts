import type { FieldNodeRecord } from '../../../../record';
import type { NodeStateFlags } from '../../../../types/state';
import { commitInteractionPatch } from '../../../commit';
import { publishInteractionPatch } from '../../../publish';
import { attachRecordSettlement } from '../state/attachRecordSettlement';

/**
 * Commit an explicit interaction patch and display it without solving the form.
 * @param node - Mounted or prepared public record.
 * @param patch - Flags to set, or absence to clear them.
 */
export function settleFieldNodeInteraction<Self extends FieldNodeRecord<Self>>(
  node: Self,
  patch?: NodeStateFlags,
): void {
  const record = attachRecordSettlement(node.rootNode);
  const instance = record.instances.get(node);
  const memory = instance === undefined ? undefined : commitInteractionPatch(record.state, instance, patch);
  publishInteractionPatch(node, memory, patch);
}
