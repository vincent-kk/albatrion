import type { AuthoredSchema } from '../../../../foundations/types/jsonSchema';
import { createFlatSchema } from './createFlatSchema';
import { createFlatValue } from './createFlatValue';
import { requireNode } from './requireNode';
import type { Scenario } from './types';

/**
 * Grow n unrelated formulas while fixing the changed field's depth and cone.
 * @param fieldCount - Number of sibling formulas that read an unchanged source
 * @returns A leaf write at depth 12 that changes one formula and its ancestors
 */
export function createLeafWrite(fieldCount: number): Scenario {
  let branch: AuthoredSchema = {
    type: 'object',
    properties: {
      changed: { type: 'number' },
      dependent: { type: 'number', controls: { derived: '../changed + 1' } },
    },
  };
  let input: unknown = { changed: 0, dependent: 1 };
  for (let depth = 1; depth < 11; depth++) {
    branch = { type: 'object', properties: { next: branch } };
    input = { next: input };
  }
  return {
    description:
      'n unrelated formulas grow with d=12 and a fixed c of one dependent formula and its ancestors.',
    schema: createFlatSchema(
      fieldCount,
      { type: 'number', controls: { derived: '../source + 1' } },
      { branch, source: { type: 'number' } },
    ),
    initialValue: {
      branch: input,
      source: 0,
      ...createFlatValue(fieldCount, 1),
    },
    prepare(root) {
      const node = requireNode(root, `/branch${'/next'.repeat(10)}/changed`);
      return () => node.setValue(2);
    },
  };
}
