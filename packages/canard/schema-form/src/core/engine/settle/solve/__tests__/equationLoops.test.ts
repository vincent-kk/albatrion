import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

it('keeps the last complete sweep when a loop member exhausts changed evaluations', () => {
  const schema = {
    type: 'object',
    properties: {
      first: { type: 'number', controls: { derived: '(../second ?? 0) + 1' } },
      second: { type: 'number', controls: { derived: '(../first ?? 0) + 1' } },
      independent: { type: 'string', controls: { derived: '"ready"' } },
      blocked: { type: 'number', controls: { derived: '../first' } },
    },
  };
  const actual = solve(makeSolveInput(schema, {}));
  const reference = step(schema, undefined, { kind: 'load', value: {} });
  expect(actual.kind).toBe('budget');
  expect(reference.error?.kind).toBe('solve');
  if (actual.kind !== 'budget' || reference.error?.kind !== 'solve')
    throw new Error('Expected both calculations to exhaust a loop');
  expect(actual.diagnostic.output).toEqual(reference.readings.get('')?.output);
  expect(actual.failure.kind).toBe('loop');
  if (actual.failure.kind !== 'loop') throw new Error('Expected loop members');
  expect(
    actual.failure.members.map(
      ({ instance }) =>
        actual.diagnostic.fields.get(instance)?.context.dataPath,
    ),
  ).toEqual(reference.error.members.map(({ path }) => path));
});

it('discovers the declarations of positions created by a computed array', () => {
  const schema = {
    type: 'object',
    properties: {
      count: { type: 'number' },
      rows: {
        type: 'array',
        controls: {
          derived:
            'Array.from({ length: ../count }, (_, value) => ({ value }))',
        },
        items: {
          type: 'object',
          properties: {
            value: { type: 'number' },
            copy: {
              type: 'number',
              controls: { derived: '(../value ?? 0) + 1' },
            },
          },
        },
      },
    },
  };
  const source = { count: 2 };
  const actual = solve(makeSolveInput(schema, source));
  const reference = step(schema, undefined, { kind: 'load', value: source });
  expect(actual.kind).toBe('solved');
  if (actual.kind !== 'solved') throw new Error('Expected a complete solution');
  expect(actual.view.output).toEqual(reference.readings.get('')?.output);
  expect(actual.lineageAdvances).toHaveLength(reference.state.nextInstance);
});

it('names an exhausted condition even when its field is absent in the diagnostic', () => {
  const schema = {
    type: 'object',
    properties: {
      x: { type: 'string', controls: { active: '../x === undefined' } },
    },
  };
  const value = { x: 'D' };
  const reference = step(schema, undefined, { kind: 'load', value });
  const actual = solve(makeSolveInput(schema, value));
  if (actual.kind !== 'budget' || actual.failure.kind !== 'loop')
    throw Error('Expected an unstable condition');
  expect(reference.error?.kind).toBe('solve');
  expect(actual.failure.members.map(({ dataPath }) => dataPath)).toEqual(
    reference.error?.members.map(({ path }) => path),
  );
});
