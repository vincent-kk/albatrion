import { expect, it } from 'vitest';

import { play } from './play';
import type { Schema } from './types';

it('materializes eighty supplied recursive links without a reaction charge', () => {
  const schema = {
    $defs: {
      L: {
        type: 'object',
        properties: { next: { $ref: '#/$defs/L' } },
      },
    },
    $ref: '#/$defs/L',
  };
  let input: Schema = { value: 0 };
  for (let depth = 0; depth < 80; depth++) input = { next: input };
  const result = play(schema, input);
  expect(result.error).toBeUndefined();
  expect(result.readings.get('')?.output).toEqual(input);
});
