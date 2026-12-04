import type { ProjectedField } from '../../../types/projectedField';
import { selectProjectedChildren } from '../../projection/utils/selectProjectedChildren';

/**
 * Resolve a reporting address with the canonical breadth-first duplicate precedence.
 * @param root - Projection containing the public and inactive candidates
 * @param pointer - A bound host or target address past allocation
 * @returns Last live candidate, or the first inactive one
 */
export function findReportingField(
  root: ProjectedField,
  pointer: string,
): ProjectedField | undefined {
  let fieldAtAddress: ProjectedField | undefined;
  const pending = [root];
  for (const field of pending) {
    if (field.pointer === pointer) {
      if (field.isLive || fieldAtAddress === undefined) fieldAtAddress = field;
    } else {
      pending.push(...selectProjectedChildren(field, pointer, field.children));
    }
  }
  return fieldAtAddress;
}
