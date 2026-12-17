import {
  VALIDATION_DESTINATION_OWN,
} from '@/schema-form/core/engine/foundations/constants/validationDestination';

import { find } from '../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../structures/record';
import {
  type ValidationIssueDestination,
  walkValidationIssuePath,
} from '../../../../validation';

/**
 * Resolve an external error by the field navigation rules before looking for a live prefix.
 * @param root - Live root that owns the external error list.
 * @param path - Original field address supplied with the error.
 * @returns The named node or the fallback destination, null when only the root list holds the issue.
 */
export const resolveExternalErrorDestination = <
  Self extends FieldNodeRecord<Self>,
>(
  root: Self,
  path: string,
): ValidationIssueDestination<Self> | null => {
  const node = find(root, path);
  return node ? { kind: VALIDATION_DESTINATION_OWN, node } : walkValidationIssuePath(root, path);
};
