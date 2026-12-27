import { setDataProperty } from '@winglet/common-utils/object';

import type { Portion } from '../../../../../structures/state/types/portion';
import { isEmptyPortion } from './isEmptyPortion';

/**
 * Read a portion as one value. The original of a field comes before a key of the same name.
 * @param portion - The portion.
 * @returns The value, or undefined when the address holds nothing.
 */
export function readPortion(portion: Portion): unknown {
  if (portion.kind === 'whole') return portion.value;
  if (portion.kind === 'rows')
    return portion.rows.map(({ own, field }) =>
      isEmptyPortion(field) ? own : readPortion(field),
    );
  const value: Record<string, unknown> = {};
  for (const [name, field] of portion.fields)
    setDataProperty(value, name, readPortion(field));
  for (const [key, own] of Object.entries(portion.own ?? {}))
    if (!portion.fields.has(key)) setDataProperty(value, key, own);
  return value;
}
