import type { ReadProtectionTypes } from '../../../types/sourceState';
import type { ProjectedField } from '../../types/projectedField';

/**
 * Bind typed initial addresses to their provisional selection.
 * @param root - Projection for the equation being evaluated
 * @returns Selected kinds at an address, with absence for opaque keys
 */
export const readProjectedProtectionTypes =
  (root: ProjectedField): ReadProtectionTypes =>
  (path) => {
    let field: ProjectedField | undefined = root;
    for (const token of path) field = field?.loadChildren?.get(token);
    return field?.types;
  };
