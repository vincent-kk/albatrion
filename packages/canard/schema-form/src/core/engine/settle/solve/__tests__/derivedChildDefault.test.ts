import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

it('offers a default for a child the parent formula leaves empty', () => {
  const schema = {
    type: 'object',
    properties: {
      seed: { type: 'number' },
      box: {
        type: 'object',
        controls: { derived: '({ amount: ../seed })' },
        properties: {
          amount: { type: 'number' },
          label: {
            type: ['string', 'number', 'boolean', 'object', 'array', 'null'],
            default: 'filled',
          },
        },
      },
    },
  };
  const data = { seed: 3 };
  const reference = step(schema, undefined, { kind: 'load', value: data });
  const actual = solve(makeSolveInput(schema, data));
  if (actual.kind !== 'solved') throw Error('Expected a complete solution');
  const label = actual.view.defaultPlaces.find(({ path }) => path[1] === 'label');
  expect(reference.readings.get('/box/label')?.output).toBe('filled');
  expect(label?.value).toBe(reference.readings.get('/box/label')?.output);
});
