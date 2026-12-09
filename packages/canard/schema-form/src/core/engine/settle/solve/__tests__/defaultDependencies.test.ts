import { expect, it } from 'vitest';

import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

it('links a latent default directly to the place read by its gate', () => {
  const schema = {
    type: 'object',
    properties: { ready: { type: 'boolean', default: true } },
    allOf: [
      {
        controls: { active: './ready === true' },
        properties: { delayed: { type: 'string', default: 'waited' } },
      },
    ],
  };
  const actual = solve(makeSolveInput(schema, {}));
  if (actual.kind !== 'solved') throw new Error('Expected complete solution');
  expect(
    actual.view.defaultDependencies.map(({ waiting, prerequisite }) => [
      waiting,
      prerequisite,
    ]),
  ).toEqual([[['delayed'], ['ready']]]);
});
