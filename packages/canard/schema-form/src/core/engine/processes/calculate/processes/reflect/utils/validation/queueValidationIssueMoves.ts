import { FieldNodeEventType, isTreeRecord, queueNonSettleEvent } from '../../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../../structures/record';
import { type ReplacedIssueLists, readFieldNodeUnboundErrors } from '../../../../../validate';

/**
 * Announce validator issues that changed hands or addresses while the form changed, so `onValidate` and error readers see them.
 * @param root - Live form root owning the stores
 * @param lists - The nodes whose lists changed, and whether the list of the form changed too; a record that has left hears nothing
 */
export const queueValidationIssueMoves = <Self extends FieldNodeRecord<Self>>(
  root: Self,
  { own, unbound, isGlobal }: ReplacedIssueLists<Self> & { readonly isGlobal?: boolean },
): void => {
  const { runtime } = root;
  for (const node of own)
    if (isTreeRecord<Self>(node, runtime) && !node.isDetached)
      queueNonSettleEvent(
        node,
        FieldNodeEventType.UpdateError,
        runtime.validationErrors?.get(node) ?? [],
      );
  for (const node of unbound)
    if (!node.isDetached)
      queueNonSettleEvent(
        node,
        FieldNodeEventType.UpdateUnboundError,
        readFieldNodeUnboundErrors(node),
      );
  if (isGlobal)
    queueNonSettleEvent(
      root,
      FieldNodeEventType.UpdateGlobalError,
      runtime.globalErrors ?? [],
    );
};
