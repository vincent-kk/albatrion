import { it } from 'vitest';

import type { BlueprintSchema } from '../../../structures/blueprint';
import { mountPublicTree } from './fixtures/mountPublicTree';
import { runOnStepReference } from './fixtures/runOnStepReference';

it.each(['oneOf', 'anyOf'] as const)(
  'selects the controls of each child a %s fragment declares',
  (keyword) => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        source: { type: 'string' },
        target: { type: 'string' },
        other: { type: 'string' },
      },
      [keyword]: [
        {
          properties: {
            target: { type: 'string', controls: { derived: '../source' } },
          },
        },
      ],
    };
    runOnStepReference(schema, () => {
      const { at } = mountPublicTree(schema, { source: 'A' });
      at('/source').setValue('B');
    });
  },
);
