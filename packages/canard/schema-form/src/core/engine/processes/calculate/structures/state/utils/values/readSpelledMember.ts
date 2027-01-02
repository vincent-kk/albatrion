import { isArray } from '@winglet/common-utils/filter';

import { isCanonicalArrayIndex } from '../../../../../../foundations/utils/paths/isCanonicalArrayIndex';
import { readMember } from './readMember';

/**
 * Read one member of a value by a step of a path, which does not say whether it is a name or a position: a field can be named like a
 * position of a list, and an object can have a key with the number of a row. The value tells it.
 * @param value - The value.
 * @param step - The step. A list has a position only where it is spelled as a JSON Pointer spells one, so `01` names none.
 * @returns The member, or undefined when the value has none.
 */
export const readSpelledMember = (
  value: unknown,
  step: string | number,
): unknown =>
  isArray(value)
    ? typeof step === 'number' || isCanonicalArrayIndex(step)
      ? readMember(value, Number(step))
      : undefined
    : readMember(value, String(step));
