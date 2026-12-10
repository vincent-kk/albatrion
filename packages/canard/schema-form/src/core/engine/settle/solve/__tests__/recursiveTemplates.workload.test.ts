import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type { Schema } from '../../../__tests__/step-reference/types';
import type { ModelValue } from '../../types/modelData';
import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

/**
 * Compare a recursive or shared template on an initial source.
 * @param schema - Authored definition graph
 * @param source - Plain input supplying the admitted template depth
 */
const expectReferenceOutput = (schema: Schema, source: ModelValue) => {
  const actual = solve(makeSolveInput(schema, source));
  const reference = step(schema, undefined, { kind: 'load', value: source });
  expect(actual.kind).toBe('solved');
  if (actual.kind !== 'solved') throw new Error('Expected a complete solution');
  expect(actual.view.output).toEqual(reference.readings.get('')?.output);
};

it('discovers eighty supplied recursive positions without charging them', () => {
  const schema = {
    $defs: {
      L: {
        type: 'object',
        properties: { next: { type: 'array', items: { $ref: '#/$defs/L' } } },
      },
    },
    $ref: '#/$defs/L',
  };
  let source: ModelValue = { value: 0 };
  for (let depth = 0; depth < 80; depth++) source = { next: [source] };
  expectReferenceOutput(schema, source);
});
