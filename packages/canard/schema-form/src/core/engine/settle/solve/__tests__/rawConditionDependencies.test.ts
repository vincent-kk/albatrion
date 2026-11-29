import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import { solve } from '../solve';
import { calculateSolution } from '../utils/graph/calculateSolution';
import { makeSolveInput } from './makeSolveInput';

/** A type selector reads the raw field only after its admission is decided. */
const typed = {
  type: 'object',
  properties: {
    enabled: { type: 'boolean' },
    p: {
      type: ['string', 'number'],
      controls: { active: '../enabled' },
    },
  },
  allOf: [
    {
      controls: { active: 'typeof ./p === "string"' },
      properties: { p: { type: 'number' } },
    },
  ],
};

it('resolves admission before a raw type selector in either compatible order', () => {
  const source = { enabled: true, p: '7' };
  const input = makeSolveInput(typed, source);
  const expected = step(typed, undefined, {
    kind: 'load',
    value: source,
  }).readings.get('')?.output;
  expect(expected).toEqual({ enabled: true, p: 7 });
  const actual = calculateSolution(input, true);
  expect(actual).toEqual(solve(input));
  expect(actual.kind === 'solved' && actual.view.output).toEqual(expected);
});

it('follows the reference when projection omits the exact raw type target', () => {
  const source = { enabled: true, p: '' };
  const result = solve(makeSolveInput(typed, source));
  const expected = step(typed, undefined, { kind: 'load', value: source });
  expect(expected.readings.get('/p')?.types).toEqual(['string', 'number']);
  expect(result.kind).toBe('solved');
  if (result.kind !== 'solved') throw new Error('Expected a complete solution');
  expect(
    [...result.view.fields.values()].find(
      ({ context }) => context.dataPath === '/p',
    )?.types,
  ).toEqual(expected.readings.get('/p')?.types);
});

it('does not evaluate an inner condition when its enclosing clause is off', () => {
  const schema = {
    type: 'object',
    properties: { enabled: { type: 'boolean' } },
    allOf: [
      {
        controls: { active: './enabled' },
        allOf: [
          {
            controls: { active: '@.check()' },
            properties: { branch: { type: 'string' } },
          },
        ],
      },
    ],
  };
  const source = { enabled: false, branch: 'held' };
  const context = {
    check() {
      throw new Error('enclosing condition is off');
    },
  };
  const actual = solve({ ...makeSolveInput(schema, source), context });
  const reference = step(schema, undefined, {
    kind: 'load',
    value: source,
    context,
  });
  expect(reference.failures).toBeUndefined();
  expect(actual.evaluations.filter(({ error }) => error)).toEqual([]);
});
