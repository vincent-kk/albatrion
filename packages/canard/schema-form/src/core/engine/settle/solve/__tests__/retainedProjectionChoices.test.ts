import { expect, it } from 'vitest';

import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

it('shares immutable ordinary projection choices while preserving authored order', () => {
  const result = solve(
    makeSolveInput(
      {
        type: 'object',
        properties: {
          first: { type: 'number' },
          second: { type: 'number' },
          ordered: {
            type: 'object',
            properties: {
              first: { type: 'number' },
              second: { type: 'number' },
            },
            options: { propertyOrder: ['second', 'first'] },
          },
        },
      },
      { first: 1, second: 2, ordered: { first: 3, second: 4 } },
    ),
  );
  if (result.kind !== 'solved')
    throw new Error('Expected an ordinary completed view');
  const readings = [...result.view.fields.values()];
  const choicesAt = (name: string) =>
    readings.find(({ path }) => path.length === 1 && path[0] === name)?.settings
      ?.projection;
  const first = choicesAt('first');
  expect(first).toBeDefined();
  expect(choicesAt('second')).toBe(first);
  expect(Object.isFrozen(first)).toBe(true);
  expect(choicesAt('ordered')?.propertyOrder).toEqual(['second', 'first']);
  expect(
    readings.find(({ path }) => path.length === 1 && path[0] === 'ordered')
      ?.output,
  ).toEqual({ second: 4, first: 3 });
});
