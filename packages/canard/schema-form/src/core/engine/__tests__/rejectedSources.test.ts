import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import { ValidationMode } from '../foundations/types/state';

const open = (properties: object, allOf: object[], defaultValue: unknown) =>
  nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties, allOf } as AuthoredSchema,
    defaultValue,
    validationMode: ValidationMode.None,
  });

const number = { type: 'number' };
/** A piece that applies once the default of `choose` is in the form. */
const chosen = (focus: object) => ({
  controls: { active: '/choose === true' },
  properties: { focus },
});
const choose = { type: 'boolean', default: true };
/** A field whose handler writes a value over `focus` as the form opens. */
const over = (value: unknown) => ({
  type: 'boolean',
  controls: {
    inject: (go: unknown) => (go ? { '/focus': value } : {}),
  },
});

type Case = [
  title: string,
  properties: object,
  allOf: object[],
  initial: object,
  value: object,
];

/** What a form shows of data a field cannot read, next to defaults and rules. The outputs are the model's. */
it.each<Case>([
  [
    'the default of a child, not the one its parent has for it',
    {
      box: {
        type: 'object',
        default: { keep: 7, fill: 8 },
        properties: { keep: number, fill: { ...number, default: 9 } },
      },
    },
    [],
    { box: { keep: '2', fill: 'bad' } },
    { box: { keep: 2, fill: 9 } },
  ],
  [
    'what a formula read of a default that left in the next wave',
    {
      stop: { type: 'boolean', default: true },
      contender: {
        ...number,
        default: 5,
        controls: { active: '/stop !== true' },
      },
      receipt: { ...number, controls: { derived: '/contender' } },
    },
    [],
    {},
    { stop: true, receipt: 5 },
  ],
  [
    'no value where a default is selected for a text that has a source already',
    { focus: { type: 'string' }, choose },
    [chosen({ type: 'string', default: 'filled' })],
    { focus: null },
    { focus: undefined, choose: true },
  ],
  [
    'no value in a row where a default is selected for the list later',
    { focus: { type: 'array', items: number }, choose },
    [chosen({ type: 'array', default: [7, 8, 9] })],
    { focus: ['2', 'bad'] },
    { focus: [2, undefined], choose: true },
  ],
  [
    'the child a rule may not take away, without the one nobody can read',
    {
      go: over([]),
      focus: { type: 'object', properties: { keep: number, fill: number } },
    },
    [],
    { go: true, focus: { keep: '2', fill: 'bad' } },
    { go: true, focus: { keep: 2 } },
  ],
])('shows %s', (_title, properties, allOf, initial, value) => {
  const root = open(properties, allOf, initial);
  expect(root.value).toEqual(value);
});

it('has no rows where neither the data nor the value of a rule is a list', () => {
  const root = open(
    {
      go: over({ left: 1 }),
      focus: { type: 'array', prefixItems: [{ type: 'string' }, number] },
    },
    [],
    { go: true, focus: null },
  );
  expect(root.find('/focus')!.value).toBeUndefined();
  expect([root.find('/focus/0'), root.find('/focus/1')]).toEqual([null, null]);
});

it('stores a number written over a text that reads as the same number', () => {
  const root = open({ echo: number }, [], { echo: '3' });
  const echo = root.find('/echo')!;
  expect([echo.value, echo.source]).toEqual([3, '3']);
  echo.setValue(3);
  expect([echo.value, echo.source]).toEqual([3, 3]);
});
