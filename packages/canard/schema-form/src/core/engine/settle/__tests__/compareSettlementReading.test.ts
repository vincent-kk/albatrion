import { expect, it } from 'vitest';

import { step } from '../../__tests__/step-reference/step';
import { blueprint } from '../../blueprint';
import { operation } from '../operation';
import { createSettlementState } from '../operation/utils/state/createSettlementState';
import type { FieldReading } from '../types/solvedState';
import { compareSettlementReading } from './fixtures/compareSettlementReading';
import { operationInput } from './fixtures/operationInput';

/** Independent corruptions that preserve the value, output and kept source. */
const mutations: readonly [
  label: string,
  mutate: (field: FieldReading) => FieldReading,
][] = [
  [
    'projection settings',
    (field) => ({
      ...field,
      settings: field.settings && {
        ...field.settings,
        projection: { ...field.settings.projection, omitEmpty: false },
      },
    }),
  ],
  [
    'departure settings',
    (field) => ({
      ...field,
      departure: {
        ...field.departure,
        hasOwnSetting: true,
        inactiveValue: 'other',
      },
    }),
  ],
  ['type conflict', (field) => ({ ...field, hasTypeConflict: true })],
  [
    'effective schema types',
    (field) => ({
      ...field,
      context: { ...field.context, jsonSchema: { type: 'boolean' } },
    }),
  ],
];

it.each(mutations)('rejects changed %s', (label, mutate) => {
  const schema = {
    type: 'object',
    properties: { word: { type: 'string' } },
  };
  const load = { kind: 'load', value: { word: 'word' } } as const;
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const actual = operation(state, operationInput(load));
  const reference = step(schema, undefined, load);
  if (actual.kind !== 'settled') throw Error('Expected a completed operation');
  compareSettlementReading(state, actual, reference);
  const fields = new Map(actual.published.fields);
  const field = [...fields.values()].find(
    ({ context }) => context.dataPath === '/word',
  );
  if (!field) throw Error('Expected the word field');
  fields.set(field.instance, mutate(field));
  expect(() =>
    compareSettlementReading(
      state,
      { ...actual, published: { ...actual.published, fields } },
      reference,
    ),
  ).toThrow(label);
});
