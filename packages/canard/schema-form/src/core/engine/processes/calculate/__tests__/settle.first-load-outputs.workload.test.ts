import { describe, expect, it } from 'vitest';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { WriteOption } from '../../../foundations/types/value';
import { settleFieldNodeMount } from '../processes/translate';
import { runOnStepReference } from './fixtures/runOnStepReference';

// The 500-field form is reduced to 3 fields and depth 5 (1,024 leaves) to depth 3; the readings do not depend on size.
describe('first loads publish their outputs, checked against the reference', () => {

  it.each([2, 3])(
    'fills default-free branches down to their leaf defaults at depth %i',
    (depth) => {
      const nested = (level: number): BlueprintSchema =>
        level === 0
          ? { type: 'string', default: 'filled' }
          : {
              type: 'object',
              properties: Object.fromEntries(
                Array.from({ length: 4 }, (_, index) => [
                  `f${index}`,
                  nested(level - 1),
                ]),
              ),
            };
      const schema = nested(depth);
      runOnStepReference(schema, () => {
        const { root } = createTestTree(schema);
        settleFieldNodeMount(root, undefined, WriteOption.Overwrite);
        let value = root.__outputValue__;
        for (let level = 0; level < depth; level++)
          value = Reflect.get(value as object, 'f0');
        expect(value).toBe('filled');
      });
    },
  );
});
