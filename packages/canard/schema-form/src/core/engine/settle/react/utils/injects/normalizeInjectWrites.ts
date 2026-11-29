import { resolveWriteSegments } from '@/schema-form/helpers/jsonPointer';

import type { FieldPath, RuleInstance } from '../../../types/address';
import type { InjectReturns } from '../../../types/reactions';
import { copyWriteValue } from '../values/copyWriteValue';
import { readInjectEntries } from './readInjectEntries';

/**
 * Convert one handler return to isolated writes in its returned entry order.
 * @param returned - Path map, ordered path/value list, or an empty return.
 * @param origin - Decoded data address of this handler's field.
 * @param rule - Firing identity attached to every defined write.
 * @returns A write for each defined entry, including overlapping destinations.
 */
export function normalizeInjectWrites(
  returned: unknown,
  origin: FieldPath,
  rule: RuleInstance,
): InjectReturns['writes'] {
  return readInjectEntries(returned).flatMap(({ pointer, value, index }) => {
    const copy = copyWriteValue(value);
    return copy === undefined
      ? []
      : [
          {
            target: {
              segments: resolveWriteSegments(origin, pointer),
            },
            value: copy,
            mode: 'replace',
            origin: { kind: 'inject', rule, returnIndex: index },
          },
        ];
  });
}
