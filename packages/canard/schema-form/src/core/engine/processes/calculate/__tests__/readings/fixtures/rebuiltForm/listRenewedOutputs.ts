import { isDeepStrictEqual } from 'node:util';

import { hasSameOrderedKeys } from '@/schema-form/core/engine/__tests__/fixtures/hasSameOrderedKeys';

import type { EngineState } from '../../../../structures/state/types/engineState';

/**
 * Look for outputs that are another object than the one that already stood for the same value: the output the same
 * lifetime had before the input, and the one the field around it holds at its address.
 * @param former - The output of each lifetime after the input before; empty for the load.
 * @param readings - The readings of the live fields after an input.
 * @returns One line per output that is no longer the same object.
 */
export function listRenewedOutputs(
  former: ReadonlyMap<number, unknown>,
  readings: EngineState['readings'],
): string[] {
  return [...readings].flatMap(([ref, { output, parentRef, segments }]) => {
    if (typeof output !== 'object' || output === null) return [];
    const path = '/' + segments.join('/');
    const before = former.get(ref);
    const around =
      parentRef === undefined ? undefined : readings.get(parentRef)?.output;
    const isRenewed =
      !Object.is(before, output) &&
      isDeepStrictEqual(before, output) &&
      hasSameOrderedKeys(before, output);
    const isApart =
      typeof around === 'object' &&
      around !== null &&
      !Object.is(Reflect.get(around, segments.at(-1)!), output);
    return [
      ...(isRenewed ? ['a new object for the same output of ' + path] : []),
      ...(isApart ? ['another object than the parent has for ' + path] : []),
    ];
  });
}
