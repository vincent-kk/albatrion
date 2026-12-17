import { expect, it } from 'vitest';

import { OutsideReferenceError } from './OutsideReferenceError';
import { compileExpression } from './compileExpression';
import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { step } from './step';

it('standalone relative pointer operators address the current or parent node', () => {
  const schema = {
    type: 'object',
    properties: {
      box: {
        properties: {
          x: { type: 'number' },
          mirror: {
            type: JSON_VALUE_TYPES,
            controls: { derived: '(../)?.x ?? -1' },
          },
        },
        allOf: [
          {
            controls: { active: '(./)?.x === 42' },
            properties: {
              witness: { type: JSON_VALUE_TYPES, default: 'current' },
            },
          },
        ],
      },
    },
  };
  const result = step(schema, undefined, {
    kind: 'load',
    value: { box: { x: 42 } },
  });
  expect(result.readings.get('')?.output).toEqual({
    box: { mirror: 42, witness: 'current', x: 42 },
  });
});

it('invalid blocks raise the typed subset error and parenthesized objects work', () => {
  expect(() => compileExpression('{ a: ../x, b: ../x }', 'derived')).toThrow(
    OutsideReferenceError,
  );
  expect(() =>
    compileExpression('{ a: (../x), b: (../x) }', 'derived'),
  ).toThrow(OutsideReferenceError);
  expect(compileExpression('{ a: ../x }', 'derived').run([7])).toBeUndefined();
  expect(
    compileExpression('({ a: (../x), b: (../x) })', 'derived').run([7]),
  ).toEqual({ a: 7, b: 7 });
});
