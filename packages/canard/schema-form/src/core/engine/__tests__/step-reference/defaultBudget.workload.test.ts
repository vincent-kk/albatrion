import { expect, it } from 'vitest';

import { play } from './play';
import { item } from './fixtures/defaultBudget.setup';

it('charges 80 loaded siblings independently', () => {
  const schema = {
    type: 'object',
    properties: { rows: { type: 'array', items: item } },
  };
  const loaded = play(schema, { rows: Array.from({ length: 80 }, () => ({})) });
  expect(loaded.error).toBeUndefined();
  expect(loaded.readings.get('/rows')?.output).toEqual(
    Array.from({ length: 80 }, () => ({ x: 1 })),
  );
});
