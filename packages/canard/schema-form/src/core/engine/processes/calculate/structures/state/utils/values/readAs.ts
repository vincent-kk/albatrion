import {
  SCHEMA_TYPE_BOOLEAN,
  SCHEMA_TYPE_NUMBER,
} from '@/schema-form/constants/jsonSchemaTypes';

import {
  BOOLEAN_STRING_FALSE,
  BOOLEAN_STRING_TRUE,
} from '@/schema-form/core/engine/foundations/constants/booleanString';
import { parseNumber } from '@/schema-form/core/engine/foundations/utils/parse/utils/number/parseNumber';

import { K_BOOLEAN, K_NUMBER, K_STRING } from '../../../contract/utils/kinds/kindBits';
import { isAccepted } from './isAccepted';

/**
 * Read a source as one of the accepted kinds: kept as is when accepted, else converted between
 * string, number and boolean when the mask allows it.
 * @param mask - The field's accepted kinds, a bit set of the `K_*` constants.
 * @param value - The stored source.
 * @returns The accepted reading, or ⊥ (undefined) when none exists. A text converts to the finite number that
 *   it spells (`parseNumber`).
 */
export function readAs(mask: number, value: unknown): unknown {
  if (value === undefined) return undefined;
  if (isAccepted(mask, value)) return value;
  const valueType = typeof value;
  if (
    (mask & K_STRING) !== 0 &&
    ((valueType === SCHEMA_TYPE_NUMBER && Number.isFinite(value)) || valueType === SCHEMA_TYPE_BOOLEAN)
  )
    return String(value);
  if ((mask & K_NUMBER) !== 0) {
    if (valueType === SCHEMA_TYPE_BOOLEAN) return value ? 1 : 0;
    if (typeof value === 'string') {
      const parsed = parseNumber(value);
      if (parsed !== undefined) return parsed;
    }
  }
  if ((mask & K_BOOLEAN) !== 0) {
    if (value === BOOLEAN_STRING_TRUE) return true;
    if (value === BOOLEAN_STRING_FALSE) return false;
    if (value === 1) return true;
    if (value === 0) return false;
  }
  return undefined;
}
