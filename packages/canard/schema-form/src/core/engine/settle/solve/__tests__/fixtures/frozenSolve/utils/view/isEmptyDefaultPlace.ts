// Frozen from 5d8267fd8 for the independent Solve oracle.
import { isArray } from '@winglet/common-utils/filter';

import { readAcceptedValue } from '../../../../../../../behaviors/index';
import type { LoadProtection } from '../../../../../../types/sourceState';
import { isLoadScope } from '../../../../../../utils/loadProtection/isLoadScope';
import { isPlainValueObject } from '../../../../../../utils/readings/isPlainValueObject';
import type { DefaultProjection } from '../../../../../types/defaultProjection';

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
