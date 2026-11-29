import { expect, it, vi } from 'vitest';

import { play } from '../../../__tests__/step-reference/play';
import { compareDefault } from './fixtures/compareDefault';

vi.mock(import('../../../__tests__/step-reference/settleInput/chooseNextDefault'), async (original) => {
  const { chooseNextDefault } = await original();
  return {
    chooseNextDefault: (...input: Parameters<typeof chooseNextDefault>) => {
      const expected = chooseNextDefault(...input);
      compareDefault(input, expected);
      return expected;
    },
  };
});

it('matches every default decision of a scalar fill', () => {
  const result = play(
    { type: 'object', properties: { value: { type: 'string', default: 'filled' } } },
    {},
  );
  expect(result.readings.get('')?.output).toEqual({ value: 'filled' });
});
