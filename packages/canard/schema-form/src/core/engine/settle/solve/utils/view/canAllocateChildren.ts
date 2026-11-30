import type { ProjectedField } from '../../types/projectedField';

/**
 * Determine whether a dormant reference has supplied shape for child allocation.
 * @param field - Field with all potential declarations and its installed source
 * @returns Whether this layout can allocate previously unknown descendants
 */
export const canAllocateChildren = (field: ProjectedField): boolean =>
  field.isLive ||
  field.held !== undefined ||
  !field.declarations.some(
    ({ schema }) =>
      typeof schema === 'object' && typeof schema.$ref === 'string',
  );
