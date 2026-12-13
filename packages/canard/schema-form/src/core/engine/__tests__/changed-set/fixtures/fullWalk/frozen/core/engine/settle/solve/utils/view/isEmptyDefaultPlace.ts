// Frozen for judge W from src/core/engine/settle/solve/utils/view/isEmptyDefaultPlace.ts at 544b08ba1.
import { isArray } from '@winglet/common-utils/filter';

import { readAcceptedValue } from '../../../../behaviors/utils/parse/readAcceptedValue';
import type { LoadProtection } from '@/schema-form/core/engine/settle/types/sourceState';
import { isLoadScope } from '../../../utils/loadProtection/isLoadScope';
import { isPlainValueObject } from '../../../utils/readings/isPlainValueObject';
import type { DefaultProjection } from '@/schema-form/core/engine/settle/solve/types/defaultProjection';

/**
 * Inspect the unprotected source place before considering a default fill.
 * @param field - Potentially default-capable occurrence
 * @param load - Protected scope where compound entries may still be fillable
 * @returns Whether its raw source is unaccepted or a compound may admit a scoped fill
 */
export const isEmptyDefaultPlace = (
  field: DefaultProjection,
  load?: LoadProtection,
): boolean => {
  if (field.template.kind === 'virtual') return false;
  return (
    readAcceptedValue(field.raw, field.types) === undefined ||
    (isLoadScope(load, field.source.path) &&
      (isPlainValueObject(field.raw) || isArray(field.raw)))
  );
};
