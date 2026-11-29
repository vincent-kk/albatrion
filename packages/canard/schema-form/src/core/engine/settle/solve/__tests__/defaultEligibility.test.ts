import { expect, it } from 'vitest';

import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

it('marks a selected default equal to the published output as ineffective', () => {
  const schema = {
    type: 'object',
    properties: {
      box: { type: 'object', default: {}, options: { omitEmpty: false } },
    },
  };
  const actual = solve(makeSolveInput(schema, {}));
  if (actual.kind !== 'solved') throw new Error('Expected complete solution');
  expect(actual.view.output).toEqual({ box: {} });
  expect(actual.view.defaultPlaces).toMatchObject([
    { path: ['box'], value: {}, isEffective: false },
  ]);
});
