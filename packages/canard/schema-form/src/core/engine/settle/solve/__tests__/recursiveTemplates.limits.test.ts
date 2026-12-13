import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

it('charges recursive demand by its authored declaration along the lineage', () => {
  const schema = {
    $defs: {
      L: {
        type: 'object',
        properties: { next: { $ref: '#/$defs/L', controls: { active: true } } },
      },
    },
    $ref: '#/$defs/L',
  };
  const reference = step(schema, undefined, { kind: 'load', value: {} });
  const actual = solve(makeSolveInput(schema, {}));
  expect(reference.error?.kind).toBe('materialize');
  expect(actual.kind).toBe('budget');
  if (actual.kind !== 'budget')
    throw new Error('Expected a lineage budget failure');
  expect(actual.failure).toMatchObject({
    kind: 'lineage',
    members: [{ schemaPath: '#/$defs/L/properties/next/controls/active' }],
  });
});

it('charges a recursive shape supplied only by a derived object proposal', () => {
  const schema = {
    $defs: {
      L: {
        type: 'object',
        controls: { derived: '({ next: {} })' },
        properties: {
          next: { $ref: '#/$defs/L', controls: { active: true } },
        },
      },
    },
    $ref: '#/$defs/L',
  };
  const reference = step(schema, undefined, { kind: 'load', value: {} });
  const input = makeSolveInput(schema, {});
  const actual = solve(input);
  expect(reference.error?.kind).toBe('materialize');
  expect(actual).toMatchObject({
    kind: 'budget',
    failure: {
      kind: 'lineage',
      members: [{ schemaPath: '#/$defs/L/controls/derived' }],
    },
  });
});
