import type { DerivedKey } from '../../../types/fieldMemory';
import { sameModelValue } from '../../../utils/readings/sameModelValue';
import { samePageBackedValue } from '../projection/compoundValue/samePageBackedValue';

/**
 * Compare derived keys by contents while leaving both argument references intact.
 * @param before - Most recently installed key for this lifetime
 * @param after - Key resolved at the current prefix
 * @returns The model staleness verdict, with page equality available for owned inputs.
 */
export function sameDerivedReadKey(before: DerivedKey | undefined, after: DerivedKey): boolean {
  if (before === after) return true;
  if (before?.declaration !== after.declaration || before.inputs.length !== after.inputs.length)
    return false;
  for (let index = 0; index < before.inputs.length; index++) {
    if (hasOwnProperty(before.inputs, index) !== hasOwnProperty(after.inputs, index)) return false;
    const left = before.inputs[index];
    const right = after.inputs[index];
    if (!(samePageBackedValue(left, right) ?? sameModelValue(left, right))) return false;
  }
  return true;
}
import { hasOwnProperty } from '@winglet/common-utils/lib';
