import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import { ARRAY, OBJECT } from '../../../graph/constants/occurrenceKinds';
import type { State } from '../../types/state';
import { isEmptyOutput } from '../../../../../../foundations/utils/projection/isEmptyOutput';

/**
 * Show a local reading as it appears at the field's path in the output: omitted (undefined) when empty under an
 * object, `null` in place of `''` under an array.
 * @param state - The state; reads the parent's kind.
 * @param id - An occurrence id.
 * @param value - The field's local reading, such as its solved value.
 * @returns The reading unchanged for the root and under other parents.
 */
export function readView(state: Pick<State, 'parent' | 'kind'>, id: number, value: unknown): unknown {
  const up = state.parent[id];
  if (up < 0 || value === undefined) return value;
  const kind = state.kind[up];
  if (kind === OBJECT) return isEmptyOutput(value) ? undefined : value;
  if (kind === ARRAY) return value === EMPTY_STRING ? null : value;
  return value;
}
