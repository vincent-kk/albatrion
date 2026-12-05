import { expect, it } from 'vitest';

import type { Schema } from '../../../__tests__/step-reference/types';
import type { ModelValue } from '../../types/modelData';
import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

it('gives callbacks the tighter bound and the selected enum intersection', () => {
  const field = readSharedField(
    { type: 'string', minLength: 3, enum: ['aaa', 'bbb'] },
    { type: 'string', minLength: 1, enum: ['bbb', 'ccc'] },
    { a: true, b: true, shared: 'bbb' },
  );
  expect(field.effectiveSchema?.schema).toMatchObject({
    minLength: 3,
    enum: ['bbb'],
  });
  expect(field.context.jsonSchema).toMatchObject({
    minLength: 3,
    enum: ['bbb'],
  });
});

it('gives callbacks the type list of the selected contribution', () => {
  const field = readSharedField(
    { type: 'string' },
    { type: ['string', 'number'] },
    { a: false, b: true, shared: '1' },
  );
  expect(field.types).toEqual(['string', 'number']);
  expect(field.context.jsonSchema).toMatchObject({
    type: ['string', 'number'],
  });
});

/**
 * Read the callback and published schemas from the same solved address.
 * @param left - Shared field declaration gated by a
 * @param right - Shared field declaration gated by b
 * @param value - Supplied form input including the gate readings
 * @returns The live reading of the shared address
 */
function readSharedField(left: Schema, right: Schema, value: ModelValue) {
  const result = solve(
    makeSolveInput(
      {
        type: 'object',
        properties: { a: { type: 'boolean' }, b: { type: 'boolean' } },
        allOf: [
          { controls: { active: './a' }, properties: { shared: left } },
          { controls: { active: './b' }, properties: { shared: right } },
        ],
      },
      value,
    ),
  );
  if (result.kind !== 'solved') throw Error('Expected a complete solution');
  const field = [...result.view.fields.values()].find(
    ({ context }) => context.dataPath === '/shared',
  );
  if (!field) throw Error('Expected a shared field');
  return field;
}
