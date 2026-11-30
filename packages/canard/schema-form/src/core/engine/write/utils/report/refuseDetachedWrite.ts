import { FormWarningCode } from '../../../../../errors';
import type { PendingFormErrorRecord } from '../../../../../errors';
import type { FieldNodeRecord } from '../../../record';
import { deliverChainRecords } from './deliverChainRecords';
import { refuseInactiveResolverWrite } from './refuseInactiveResolverWrite';

/**
 * Refuse writes through a frozen lifetime before opening a public entry chain.
 * The build supplies NODE_ENV for development-only warning delivery.
 * @param node - Reference whose `isDetached` flag describes its committed lifetime
 * @param origin - Refused public entry operation
 * @returns Whether the write has no effect
 */
export const refuseDetachedWrite = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  origin: 'load' | 'write' = 'write',
): boolean => {
  if (!node.isDetached) return false;
  if (node.rootNode.runtime.refuseSettlementCallbackWrite?.(node.path))
    return true;
  if (refuseInactiveResolverWrite(node, origin)) return true;
  if (process.env.NODE_ENV !== 'production') {
    const record: PendingFormErrorRecord = {
      level: 'warning',
      code: FormWarningCode.DetachedNodeWrite,
      message: 'A write through a detached node reference has no effect',
      path: node.path,
      details: { path: node.path },
      origin,
    };
    const { runtime } = node.rootNode;
    if (runtime.chainOccurrences)
      runtime.chainOccurrences.push({ kind: 'record', record });
    else deliverChainRecords(runtime, [record], undefined, false, origin);
  }
  return true;
};
