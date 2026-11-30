import { FormWarningCode } from '../../../../../errors';
import type { PendingFormErrorRecord } from '../../../../../errors';
import type { FieldNodeRecord } from '../../../record';
import { deliverChainRecords } from './deliverChainRecords';
import { refuseInactiveResolverWrite } from './refuseInactiveResolverWrite';

/**
 * Route a held write to its live presentation or refuse its retired lifetime.
 * The build supplies NODE_ENV for development-only warning delivery.
 * @param node - Held presentation record, possibly replaced since the caller found it
 * @param origin - Refused public entry operation
 * @returns The current record for the write, or absence when it was refused
 */
export const resolveHeldWriteNode = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  origin: 'load' | 'write' = 'write',
): Self | undefined => {
  if (!node.isDetached) return node;
  const { runtime } = node.rootNode;
  const current = runtime.resolveSettlementWriteNode?.(node);
  if (current) return current;
  if (node.rootNode.runtime.refuseSettlementCallbackWrite?.(node.path))
    return undefined;
  if (refuseInactiveResolverWrite(node, origin)) return undefined;
  if (process.env.NODE_ENV !== 'production') {
    const record: PendingFormErrorRecord = {
      level: 'warning',
      code: FormWarningCode.DetachedNodeWrite,
      message: 'A write through a detached node reference has no effect',
      path: node.path,
      details: { path: node.path },
      origin,
    };
    if (runtime.chainOccurrences)
      runtime.chainOccurrences.push({ kind: 'record', record });
    else deliverChainRecords(runtime, [record], undefined, false, origin);
  }
  return undefined;
};
