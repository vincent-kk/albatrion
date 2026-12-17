import type { AuthoredSchema } from '../../../../foundations/types/jsonSchema';
import type { Scenario } from './types';

/**
 * Mount n recursive occurrences with one value formula each and logarithmic depth.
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
      total: { type: 'number', controls: { derived: '../amount + 1' } },
      children: { type: 'array', items: { $ref: '#/$defs/branch' } },
    },
  };
  return {
    description:
      'n recursive occurrences and E=n formulas grow with logarithmic d, fixed payload width, one sibling read per formula and maximum a=2.',
    schema: { ...branch, $defs: { branch } },
    initialValue: buildValue(fieldCount),
  };
}
