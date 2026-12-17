import {
  FORM_ERROR_LEVEL_WARNING,
  FORM_ERROR_ORIGIN_WRITE,
} from '@/schema-form/constants/formError';

import {
  INACTIVE_RESOLVER_WRITE_MESSAGE,
} from '@/schema-form/core/engine/foundations/constants/errorFormatting';

import { FormWarningCode } from '../../../../../../errors';
import type { FieldNodeRecord } from '../../../../structures/record';
import { deliverChainRecords } from './deliverChainRecords';

/**
 * Refuse reentrant writes while the tree is resolving an exit's retained value.
 * The bundle supplies NODE_ENV for development-only warning delivery.
 * @param node - Attempted write target in the resolving tree
 * @param origin - Refused public entry operation
 * @returns Whether the caller must skip the entire operation and its callback
 */
export const refuseInactiveResolverWrite = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  origin: 'load' | 'write' = FORM_ERROR_ORIGIN_WRITE,
): boolean => {
  if (!node.runtime.isResolvingInactiveValue) return false;
  if (node.runtime.isReportingErrors) return true;
  if (process.env.NODE_ENV !== 'production')
    deliverChainRecords(
      node.runtime,
      [
        {
          level: FORM_ERROR_LEVEL_WARNING,
          code: FormWarningCode.WriteInInactiveResolver,
          message: INACTIVE_RESOLVER_WRITE_MESSAGE,
          path: node.path,
          details: { path: node.path },
        },
      ],
      undefined,
      false,
      origin,
    );
  return true;
};
