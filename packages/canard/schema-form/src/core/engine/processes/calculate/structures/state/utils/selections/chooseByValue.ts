import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { SelectedFacts } from '../../../graph/types/selection';
import { readAs } from '../values/readAs';

/**
 * Take the layout of a value, where the value of an address decides it.
 * @param facts - The facts the declarations of the address select, in any layout.
 * @param source - What the address holds for the one who asks (`readShownSource`, `readWrittenSource`).
 * @returns The facts laid out for the value, or the same ones where the value decides nothing.
 */
export function chooseByValue(
  facts: SelectedFacts,
  source: unknown,
): SelectedFacts {
  if (!facts.byValue) return facts;
  if (isArray(source)) return facts.byValue.rows;
  // What the types do not take is no value of the field (`readAs`), whatever waits there for another type. In a conflict the types that
  // stay are asked, so the input that the value had goes on.
  return isPlainObject(source) || readAs(facts.openKinds, source) === undefined
    ? facts.byValue.names
    : facts.byValue.rest;
}
