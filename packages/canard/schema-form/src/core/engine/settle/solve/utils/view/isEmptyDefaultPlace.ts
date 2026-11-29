import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { LoadProtection } from '../../../types/sourceState';
import type { ProjectedField } from '../../types/projectedField';
import { isLoadScope } from '../source/isLoadScope';

/**
 * Inspect the unprotected source place before considering a default fill.
 * @param field - Potentially default-capable occurrence
 * @param load - Protected scope where compound entries may still be fillable
 * @returns Whether its value or own compound presence is absent
 */
export const isEmptyDefaultPlace = (
  field: ProjectedField,
  load?: LoadProtection,
): boolean => {
  if (field.template.kind === 'virtual') return false;
  if (
    isLoadScope(load, field.source.path) &&
    ((field.types.includes('object') && isPlainObject(field.raw)) ||
      (field.types.includes('array') &&
        (isArray(field.raw) || field.source.array !== undefined)))
  )
    return true;
  return field.types.includes('object') || field.types.includes('array')
    ? (field.source.retainedContainers
        ? field.held === undefined
        : !field.source.hasSource) && field.origin === undefined
    : field.value === undefined;
};
