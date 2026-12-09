import { describe, expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type { Schema } from '../../../__tests__/step-reference/types';
import type { ModelValue } from '../../types/modelData';
import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

/**
 * Compare the array projection at its root and the liveness of every position.
 * @param schema - An array form with no reactions during the first solve
 * @param source - Raw places and ordered extras
 */
const expectArrayReadings = (schema: Schema, source: ModelValue): void => {
  const actual = solve(makeSolveInput(schema, source));
  const reference = step(schema, undefined, { kind: 'load', value: source });
  expect(actual.kind).toBe('solved');
  if (actual.kind !== 'solved') throw new Error('Expected a complete solution');
  expect(actual.view.output).toEqual(reference.readings.get('')?.output);
  expect(
    [...actual.view.fields.values()]
      .map((field) => field.context.dataPath)
      .sort(),
  ).toEqual(
    [...reference.readings]
      .filter(([, field]) => field.isLive)
      .map(([path]) => path)
      .sort(),
  );
};

describe('Solve reads installed array and tuple places', () => {
  it('interprets list items and keeps the position of an omitted leaf', () => {
    expectArrayReadings({ type: 'array', items: { type: 'number' } }, [
      '7',
      null,
      9,
    ]);
  });

  it('uses the fixed templates and preserves undeclared tuple extras in order', () => {
    expectArrayReadings(
      { type: 'array', prefixItems: [{ type: 'string' }, { type: 'number' }] },
      ['', '7', { extra: true }, 9],
    );
  });

  it('selects item folds and gives an unselected position the first authored kind', () => {
    const schema = {
      type: 'object',
      properties: {
        kind: { type: 'string' },
        rows: {
          type: 'array',
          allOf: [
            {
              controls: { active: '#/kind === "object"' },
              items: {
                type: 'object',
                properties: { count: { type: 'number' } },
              },
            },
            {
              controls: { active: '#/kind === "array"' },
              items: { type: 'array', items: { type: 'number' } },
            },
          ],
        },
      },
    };
    expectArrayReadings(schema, { kind: 'object', rows: [{ count: 3 }] });
    expectArrayReadings(schema, { kind: 'unknown', rows: [{ count: 3 }] });
  });
});
