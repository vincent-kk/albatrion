import type { ProjectedField } from '../../types/projectedField';

/**
 * Inspect the unprotected source place before considering a default fill.
 * @param field - Potentially default-capable occurrence
 * @returns Whether its value or own compound presence is absent
 */
export const isEmptyDefaultPlace = (field: ProjectedField): boolean =>
  field.template.kind !== 'virtual' &&
  (field.types.includes('object') || field.types.includes('array')
    ? !field.source.hasSource && field.origin === undefined
    : field.value === undefined);
