import { expect, it } from 'vitest';

import { compileExpression } from './compileExpression';
import { readInput } from './readInput';
import type { Kind, Value } from './types';

it('compiles distinct dependency paths without reading strings, comments, or regex text', () => {
  const formula = compileExpression(
    '{ /* ../ignored */ return /\\.\\.\\/x/.test("../x") ? (#/x + /x) / 2 : (../other); }',
    'derived',
  );
  expect(formula.paths).toEqual(['/x', '../other']);
  expect(formula.run([8, 7])).toBe(8);
});

it('registers paths in template substitutions and ignores literal template text', () => {
  const formula = compileExpression('`../literal ${../a} ${../b}`', 'derived');
  expect(formula.paths).toEqual(['../a', '../b']);
  expect(formula.run([1, 2])).toBe('../literal 1 2');
});

it('keeps adjacent punctuation inside an unparenthesized pointer token', () => {
  expect(compileExpression('../field;', 'derived').paths).toEqual([
    '../field;',
  ]);
});

it('compiles context as an independent expression input', () => {
  const expression = compileExpression('@.value + ../input', 'derived');
  expect(expression.paths).toEqual(['@', '../input']);
  expect(expression.run([{ value: 2 }, 3])).toBe(5);
});

const conversions: { input: Value; types: Kind[]; output: Value }[] = [
  { input: '42', types: ['number'], output: 42 },
  { input: '42', types: ['string', 'number'], output: '42' },
  { input: '01', types: ['number'], output: undefined },
  { input: '9007199254740993', types: ['number'], output: undefined },
  { input: '9007199254740993.0', types: ['number'], output: 9007199254740992 },
  { input: '1.2', types: ['integer'], output: 1.2 },
  { input: 1, types: ['string', 'boolean'], output: undefined },
  { input: 'false', types: ['boolean'], output: false },
  { input: null, types: ['string'], output: undefined },
  { input: Number.NaN, types: ['number'], output: undefined },
];

it.each(conversions)(
  'interprets $input under $types as $output',
  ({ input, types, output }) => {
    expect(readInput(input, types)).toBe(output);
  },
);
