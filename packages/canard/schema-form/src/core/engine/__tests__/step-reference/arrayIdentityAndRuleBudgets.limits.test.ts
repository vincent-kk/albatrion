import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { play } from './play';
import { step } from './step';

it('a 69-step cursor still spends one rule instance budget', () => {
  const schema = {
    type: 'object',
    properties: {
      idx: {
        type: JSON_VALUE_TYPES,
        default: 0,
        controls: {
          injectTo:
            'i => i < 69 ? ({["../r" + i]: true, "../idx": i + 1}) : ({})',
        },
      },
      ...Object.fromEntries(
        Array.from({ length: 69 }, (_, index) => [
          'r' + index,
          { type: JSON_VALUE_TYPES },
        ]),
      ),
    },
  };
  const loaded = play(schema, {});
  expect(loaded.error).toBeUndefined();
  expect(loaded.calls.map(({ value }) => value)).toEqual([0]);
  expect(loaded.readings.get('')?.output).toEqual({ idx: 0, r0: true });
  const result = step(schema, loaded.state, { path: '/idx', value: 1 });
  expect(result.error?.members.map(({ path }) => path)).toEqual(['/idx']);
  expect(result.calls).toHaveLength(64);
  expect(result.readings.get('')?.output).toEqual({ idx: 1, r0: true });
});
