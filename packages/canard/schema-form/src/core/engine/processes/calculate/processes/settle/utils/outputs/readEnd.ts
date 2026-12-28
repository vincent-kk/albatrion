import { isArray } from '@winglet/common-utils/filter';

import type { State } from '../../../../structures/state/types/state';
import { projectOutput } from '../../../../structures/state/utils/readings/projectOutput';

/**
 * Read how many rows a list shows at its place.
 * @param state - The state; reads whether the list leaves its empty end out.
 * @param id - The list.
 * @param value - An output of the list.
 * @returns The number of rows; 0 for a value that is no list.
 */
export function readEnd(state: State, id: number, value: unknown): number {
  const output = projectOutput(state, id, value);
  return isArray(output) ? output.length : 0;
}
