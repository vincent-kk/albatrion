import { resolveWriteSegments } from '@/schema-form/helpers/jsonPointer';

import type { BlueprintNode } from '../../../../blueprint';
import type { RuleInstance } from '../../../types/address';
import type { InputCopyState } from '../../../types/inputCopyState';
import type { InjectReturns } from '../../../types/reactions';
import { isModelValue } from '../../../utils/readings/isModelValue';
import { copyCallerInput } from '../../../utils/writes/copyCallerInput';
import { isOmittedInjectValue } from '../../../utils/writes/isOmittedInjectValue';
import { readInjectEntries } from './readInjectEntries';

/** Ordered writes from one invocation or the first refused destination. */
type NormalizedInjectWrites = Pick<InjectReturns, 'writes'> & {
  /** Authored address that cannot identify a data destination. */
  readonly rejectedAddress?: string;
};

/**
 * Convert one handler return to isolated writes in its returned entry order.
 * @param returned - Path map, ordered path/value list, or an empty return.
 * @param sourcePath - Canonical data address of this handler's field.
 * @param rule - Firing identity attached to every defined write.
 * @param inputTemplate - Authored root supplying destination candidates.
 * @param inputState - Starting solution and sources shared by the firing.
 * @returns Defined entries in order, or the authored address that rejects the invocation's writes.
 */
export function normalizeInjectWrites(
  returned: unknown,
  sourcePath: string,
  rule: RuleInstance,
  inputTemplate: BlueprintNode | undefined,
  inputState?: InputCopyState,
): NormalizedInjectWrites {
  const writes: InjectReturns['writes'][number][] = [];
  for (const { pointer, value, index } of readInjectEntries(returned)) {
    if (isOmittedInjectValue(value)) continue;
    const segments = resolveWriteSegments(sourcePath, pointer);
    const copy = segments
      ? copyCallerInput(value, inputTemplate, { segments }, inputState)
      : copyCallerInput(value);
    if (isOmittedInjectValue(copy) || !isModelValue(copy, false, true))
      throw new TypeError('Expected a reaction write value');
    if (!segments) return { writes, rejectedAddress: pointer };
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
