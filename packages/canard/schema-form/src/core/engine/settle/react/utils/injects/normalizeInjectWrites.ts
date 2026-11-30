import { resolveWriteSegments } from '@/schema-form/helpers/jsonPointer';

import type { RuleInstance } from '../../../types/address';
import type { InjectReturns } from '../../../types/reactions';
import { copyWriteValue } from '../values/copyWriteValue';
import { readInjectEntries } from './readInjectEntries';

/** Ordered writes from one invocation or the first refused destination. */
type NormalizedInjectWrites =
  | Pick<InjectReturns, 'writes'>
  | {
      /** Authored address that cannot identify a data destination. */
      readonly rejectedAddress: string;
    };

/**
 * Convert one handler return to isolated writes in its returned entry order.
 * @param returned - Path map, ordered path/value list, or an empty return.
 * @param sourcePath - Canonical data address of this handler's field.
 * @param rule - Firing identity attached to every defined write.
 * @returns Defined entries in order, or the authored address that rejects the invocation's writes.
 */
export function normalizeInjectWrites(
  returned: unknown,
  sourcePath: string,
  rule: RuleInstance,
): NormalizedInjectWrites {
  const writes: InjectReturns['writes'][number][] = [];
  for (const { pointer, value, index } of readInjectEntries(returned)) {
    const copy = copyWriteValue(value);
    if (copy === undefined) continue;
    const segments = resolveWriteSegments(sourcePath, pointer);
    if (!segments) return { rejectedAddress: pointer };
    const origin: InjectReturns['writes'][number]['origin'] = {
      kind: 'inject',
      rule,
      returnIndex: index,
    };
    Object.defineProperty(origin, 'address', { value: pointer });
    writes.push({
      target: { segments },
      value: copy,
      mode: 'replace',
      origin,
    });
  }
  return { writes };
}
