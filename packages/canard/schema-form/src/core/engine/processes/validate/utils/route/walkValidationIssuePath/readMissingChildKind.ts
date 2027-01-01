import { VALIDATION_DESTINATION_UNBOUND } from '@/schema-form/core/engine/foundations/constants/validationDestination';

import type { FieldNodeRecord } from '../../../../../structures/record';
import { VALIDATION_DESTINATION_MISSING_FINAL } from '../../../constants/validationDestination';
import { definesChild } from './definesChild';

/**
 * Tell who answers for an issue whose address leads to or below a child that a branch does not have.
 * @param node - The branch.
 * @param key - Name of the missing child.
 * @param isForbiddenValue - Whether the issue says that the child itself must have no value, which is the matter of the branch in any case.
 * @returns The kind of destination at the branch, or null for a declared child: its field is hidden, so nobody shows the issue.
 */
export const readMissingChildKind = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  key: string,
  isForbiddenValue: boolean,
):
  | typeof VALIDATION_DESTINATION_MISSING_FINAL
  | typeof VALIDATION_DESTINATION_UNBOUND
  | null => {
  if (isForbiddenValue) return VALIDATION_DESTINATION_MISSING_FINAL;
  return definesChild(node, key) ? null : VALIDATION_DESTINATION_UNBOUND;
};
