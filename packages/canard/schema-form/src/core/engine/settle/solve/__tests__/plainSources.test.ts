import { describe, expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type { Schema } from '../../../__tests__/step-reference/types';
import type { ModelValue } from '../../types/modelData';
import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

/**
 * Compare first-solve readings and allocated places up to renaming.
 * @param schema - A form with no reaction writes during load
 * @param source - The same raw input given to both calculations
 */
const expectLoadReadings = (schema: Schema, source: ModelValue): void => {
  const actual = solve(makeSolveInput(schema, source));
  const reference = step(schema, undefined, { kind: 'load', value: source });
  expect(actual.kind).toBe('solved');
  expect(reference.error).toBeUndefined();
  if (actual.kind !== 'solved') throw new Error('Expected a complete solution');
  const fields = [...actual.view.fields.values()].map((field) => [
    field.context.dataPath,
    { types: field.types, value: field.value, output: field.output },
  ]);
  const expectedFields = [...reference.readings]
    .filter(([, field]) => field.isLive)
    .map(([path, field]) => [
      path,
      { types: field.types, value: field.value, output: field.output },
    ]);
  expect(Object.fromEntries(fields)).toEqual(
    Object.fromEntries(expectedFields),
  );
  expect(actual.view.output).toEqual(reference.readings.get('')?.output);
  expect(actual.lineageAdvances.map((advance) => advance.kind)).toEqual(
    Array(reference.state.nextInstance).fill('created'),
  );
  expect(actual.derivedAdvance).toEqual([]);
  expect(actual.evaluations).toEqual([]);
};

describe('Solve with plain object and scalar sources', () => {
  it('reads an installed root scalar', () => {
    expectLoadReadings({ type: 'string' }, 'held');
  });

  it('assembles declared child values and opaque extras', () => {
    expectLoadReadings(
      {
        type: 'object',
        properties: {
          number: { type: 'number' },
          nested: { type: 'object', properties: { flag: { type: 'boolean' } } },
          missing: { type: 'string' },
        },
      },
      { number: 7, nested: { flag: false }, extra: { opaque: 3 } },
    );
  });
});
