import { expect, it, vi } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

it('evaluates a group derived once per Solve and gives each member its element', () => {
  const schema = {
    type: 'object',
    properties: {
      src: { type: 'string' },
      a: { type: 'string' },
      b: { type: 'string' },
      c: { type: 'string' },
    },
    options: {
      virtual: {
        group: {
          fields: ['a', 'b', 'c'],
          controls: { derived: '@.split(../src)' },
        },
      },
    },
  };
  const split = vi.fn((value: unknown) =>
    typeof value === 'string'
      ? value.split('')
      : [undefined, undefined, undefined],
  );
  const source = { src: 'xyz' };
  const actual = solve({
    ...makeSolveInput(schema, source),
    context: { split },
  });
  if (actual.kind !== 'solved') throw new Error('Expected a complete solution');
  expect(actual.view.output).toEqual({ src: 'xyz', a: 'x', b: 'y', c: 'z' });
  expect(split).toHaveBeenCalledExactlyOnceWith('xyz');
  split.mockClear();
  const reference = step(schema, undefined, {
    kind: 'load',
    value: source,
    context: { split },
  });
  expect(actual.view.output).toEqual(reference.readings.get('')?.output);
  expect(split).toHaveBeenCalledExactlyOnceWith('xyz');
  split.mockClear();
  const written = step(schema, reference.state, { path: '/src', value: 'abc' });
  expect(written.readings.get('')?.output).toEqual({
    src: 'abc',
    a: 'a',
    b: 'b',
    c: 'c',
  });
  expect(split).toHaveBeenCalledExactlyOnceWith('abc');
});
