import type { ProjectedField } from '../../../types/projectedField';
import { collectFieldsAtPointer } from '../utils/collectFieldsAtPointer';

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
  for (const field of collectFieldsAtPointer(root, pointer))
    if (field.isLive || fieldAtAddress === undefined) fieldAtAddress = field;
  return fieldAtAddress;
}
