// Frozen for judge W from src/core/engine/settle/solve/utils/view/canAllocateChildren.ts at 544b08ba1.
import type { ProjectedField } from '@/schema-form/core/engine/settle/solve/types/projectedField';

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
