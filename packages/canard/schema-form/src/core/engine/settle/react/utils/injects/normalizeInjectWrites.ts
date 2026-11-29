import {
  appendSegment,
  isAbsolutePath,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';

import type { RuleInstance } from '../../../types/address';
import type { InjectReturns } from '../../../types/reactions';
import { copyInjectValue } from './copyInjectValue';
import { readInjectEntries } from './readInjectEntries';

/**
 * Convert one handler return to isolated writes in its returned entry order.
 * @param returned - Path map, ordered path/value list, or an empty return.
 * @param dataPath - Canonical data address of this handler's field.
 * @param rule - Firing identity attached to every defined write.
 * @returns A write for each defined entry, including overlapping destinations.
 */
export function normalizeInjectWrites(
  returned: unknown,
  dataPath: string,
  rule: RuleInstance,
): InjectReturns['writes'] {
  return readInjectEntries(returned).flatMap(({ pointer, value, index }) => {
    const copy = copyInjectValue(value);
    return copy === undefined
      ? []
      : [
          {
            target: {
              pointer: resolveInjectPointer(dataPath, pointer),
            },
            value: copy,
            mode: 'replace',
            origin: { kind: 'inject', rule, returnIndex: index },
          },
        ];
  });
}

/**
 * Resolve a write target using the shared address grammar.
 * @param dataPath - Canonical address of the firing field.
 * @param pointer - Authored destination in the handler return.
 * @returns An absolute pointer, with the standalone context token treated as a data key.
 */
function resolveInjectPointer(dataPath: string, pointer: string): string {
  const address = resolvePointer(dataPath, pointer);
  return address && !isAbsolutePath(address)
    ? appendSegment(dataPath, address)
    : address;
}
