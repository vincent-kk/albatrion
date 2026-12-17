import {
  FORM_ERROR_LEVEL_WARNING,
  FORM_ERROR_ORIGIN_WRITE,
} from '@/schema-form/constants/formError';

import {
  CHAIN_OCCURRENCE_RECORD,
} from '@/schema-form/core/engine/foundations/constants/chain';

import { FormWarningCode } from '../../../../../../errors';
import type { PendingFormErrorRecord } from '../../../../../../errors';
import type { FieldNodeRecord } from '../../../../structures/record';
import { deliverChainRecords } from './deliverChainRecords';
import { refuseInactiveResolverWrite } from './refuseInactiveResolverWrite';

/**
 * Refuse a write through a record whose lifetime has ended.
 * The build supplies NODE_ENV for development-only warning delivery.
 * @param node - Target record held by the caller
 * @returns Whether the caller must skip the write and its updater
 */
export const refuseDetachedWrite = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): boolean => {
  if (!node.isDetached) return false;
  const { runtime } = node.rootNode;
  if (runtime.refuseSettlementCallbackWrite?.(node.path)) return true;
  if (refuseInactiveResolverWrite(node)) return true;
  if (process.env.NODE_ENV !== 'production') {
    const record: PendingFormErrorRecord = {
      level: FORM_ERROR_LEVEL_WARNING,
      code: FormWarningCode.DetachedNodeWrite,
      message: 'A write through a detached node reference has no effect',
      path: node.path,
      details: { path: node.path },
      origin: FORM_ERROR_ORIGIN_WRITE,
    };
    if (runtime.chainOccurrences)
      runtime.chainOccurrences.push({ kind: CHAIN_OCCURRENCE_RECORD, record });
    else deliverChainRecords(runtime, [record], undefined, false, FORM_ERROR_ORIGIN_WRITE);
  }
  return true;
};
