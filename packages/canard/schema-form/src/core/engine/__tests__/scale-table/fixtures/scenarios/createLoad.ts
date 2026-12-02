import type { AuthoredSchema } from '../../../../types/jsonSchema';
import type { Scenario } from './types';

/**
 * Mount n occurrences of one recursive definition with d growing logarithmically.
 * @param fieldCount - Number of recursive branch occurrences in the input
 * @returns A balanced recursive form with a fixed payload width at each occurrence
 */
export function createLoad(fieldCount: number): Scenario {
  /** Build one subtree whose left and right occurrences partition the remaining input. */
  function buildValue(count: number): { amount: number; children: unknown[] } {
    const left = Math.floor(count / 2);
    const right = count - 1 - left;
    const children = [];
    if (left) children.push(buildValue(left));
    if (right) children.push(buildValue(right));
    return { amount: 1, children };
  }
  const branch: AuthoredSchema = {
    type: 'object',
    properties: {
      amount: { type: 'number' },
      children: { type: 'array', items: { $ref: '#/$defs/branch' } },
    },
  };
  return {
    description:
      'n recursive occurrences grow with logarithmic d and fixed payload width and maximum a=2.',
    schema: { ...branch, $defs: { branch } },
    initialValue: buildValue(fieldCount),
  };
}
