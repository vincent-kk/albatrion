import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type { Schema } from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import type { FieldReading } from '../../types/solvedState';
import { operation } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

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

/** Independent corruptions of the field handed to publication. */
const publishedMutations: typeof mutations = [
  [
    'effective schema types',
    (field) => ({
      ...field,
      effectiveSchema: {
        hasTypeConflict: false,
        schema: { type: 'boolean' },
      },
    }),
  ],
  [
    'effective schema facets',
    (field) => ({
      ...field,
      effectiveSchema: {
        hasTypeConflict: false,
        schema: { type: 'string', enum: ['word'], minLength: 1, maxLength: 9 },
      },
    }),
  ],
  [
    'effective schema facets',
    (field) => ({
      ...field,
      effectiveSchema: {
        hasTypeConflict: false,
        schema: { type: 'string', enum: ['other'], minLength: 1 },
      },
    }),
  ],
  [
    'published derived settings',
    (field) => ({
      ...field,
      settings: field.settings && {
        ...field.settings,
        derived: '#/other/controls/derived',
      },
    }),
  ],
];

it.each(mutations)('rejects changed %s', (label, mutate) => {
  assertRejected(
    {
      type: 'object',
      properties: { word: { type: 'string' } },
    },
    label,
    mutate,
  );
});

it.each(publishedMutations)('rejects changed published %s', (label, mutate) => {
  assertRejected(
    {
      type: 'object',
      properties: {
        word: {
          type: 'string',
          enum: ['word'],
          minLength: 1,
          controls: { derived: '"word"' },
        },
      },
    },
    label,
    mutate,
  );
});

/**
 * Mutate only the published field after proving the original observation agrees.
 * @param schema - Form with the word field
 * @param label - Reading identified in the rejection
 * @param mutate - One deliberately incorrect replacement
 */
function assertRejected(
  schema: Schema,
  label: string,
  mutate: (field: FieldReading) => FieldReading,
): void {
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
}
