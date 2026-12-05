import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import { blueprint } from '../../../blueprint';
import { compareSelectedFieldHistory } from '../../__tests__/fixtures/compareSelectedFieldHistory';
import { namedAlternatives } from '../../__tests__/fixtures/namedAlternatives';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { operation } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';
import { compareBranchUnionSequence } from './fixtures/compareBranchUnionSequence';

it.each([
  [{ type: ['string', 'null'] }, { type: ['number', 'null'] }],
  [
    { type: 'string', nullable: true },
    { type: 'number', nullable: true },
  ],
])('intersects the accepted types of %j and %j', (left, right) => {
  const schema = namedAlternatives(left, right);
  const load = {
    kind: 'load',
    value: { a: true, b: true, shared: null },
  } as const;
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const actual = operation(state, operationInput(load));
  if (actual.kind !== 'settled') throw Error('Expected a completed operation');
  const field = [...actual.published.fields.values()].find(
    ({ context }) => context.dataPath === '/shared',
  );
  expect(field?.types, 'engine types').toEqual(['null']);
  expect(field?.hasTypeConflict, 'engine conflict').toBeUndefined();
  const reading = step(schema, undefined, load).readings.get('/shared');
  expect(
    {
      types: reading?.types,
      conflict: reading?.hasTypeConflict,
    },
    'reference types and conflict',
  ).toStrictEqual({
    types: ['null'],
    conflict: undefined,
  });
});

it('takes no null type from nullable on a declaration without its own type', () => {
  compareSelectedFieldHistory(
    {
      type: 'object',
      properties: {
        x: {
          nullable: true,
          anyOf: [{ type: 'object', properties: { y: { type: 'number' } } }],
        },
      },
    },
    [{ kind: 'load', value: { x: { y: 7 } } }],
  );
});

it.each(['object', 'array'] as const)(
  'retains a null item value when its union includes %s',
  (container) => {
    compareBranchUnionSequence(
      {
        type: 'object',
        properties: {
          list: { type: 'array', items: { type: ['string', container] } },
        },
      },
      [
        { kind: 'load', value: { list: ['seed'] } },
        { path: '/list/0', value: null },
      ],
      { value: { list: [null] } },
    );
  },
);
