import { it } from 'vitest';

import type { BlueprintSchema } from '../../../structures/blueprint';
import { mountPublicTree } from './fixtures/mountPublicTree';
import { runOnStepReference } from './fixtures/runOnStepReference';

it.each([
  [3, 1],
  [1, 3],
])(
  'publishes selected facets in authoring order (%s then %s)',
  (first, last) => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        value: { type: 'string', minLength: first },
      },
      allOf: [
        {
          controls: { active: './on' },
          properties: { value: { minLength: last } },
        },
      ],
    };
    runOnStepReference(schema, () => {
      const { at } = mountPublicTree(schema, { on: true, value: 'abc' });
      at('/on').setValue(false);
      at('/on').setValue(true);
    });
  },
);
