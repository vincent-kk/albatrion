import { describe, expect, it } from 'vitest';

import { comparePlays, createPlayComparison } from './fixtures/comparePlays';
import type { Form } from './fixtures/playForm';
import { playInDetail } from './fixtures/playInDetail';
import { omitUnrelated } from './fixtures/unrelatedData';
import {
  UNRELATED_DECLARATIONS,
  type UnrelatedName,
  addUnrelatedDeclaration,
} from './fixtures/unrelatedDeclarations';

const NUMBER = { type: 'number' };
const REFERENCE = { $ref: '#/$defs/T' };
const DEFINITIONS = { $defs: { T: NUMBER } };
const GROUP = { options: { virtual: { g: { fields: ['a', 'b'] } } } };
const MIXED = {
  type: ['object', 'array'],
  properties: { x: NUMBER },
  items: NUMBER,
};
const object = (properties: object, more: object = {}) => ({
  type: 'object',
  properties,
  ...more,
});
type Pairs = Partial<Record<UnrelatedName, string>>;
const beside = (pair: string, ...names: UnrelatedName[]): Pairs =>
  Object.fromEntries(names.map((name) => [name, pair]));
const CONDITIONS = [
  'a condition that holds',
  'a condition that does not hold',
  'a condition that reads nothing',
] as const;
/** The declarations with a handler or a reference and no condition. */
const OPENING = [
  'an idle handler',
  'an idle handler of an object',
  'a reference',
  'rows that recur',
  'a property that recurs',
  'a group',
] as const;

/** The smallest form of each kind, and the pairs of which one side does not open: `<alone> | <with the declaration>`. */
const FORMS: [form: Form, refused: Pairs][] = [
  [
    {
      name: 'formulas and default rows',
      schema: object({
        a: NUMBER,
        b: { ...NUMBER, controls: { derived: '../a + 1' } },
        rows: {
          type: 'array',
          items: object({ x: NUMBER }),
          default: [{ x: 1 }],
        },
      }),
      initial: { a: 1 },
      steps: [{ merge: { a: 2 } }, { push: ['rows', { x: 3 }] }],
    },
    {},
  ],
  [
    {
      name: 'a group and a reference',
      schema: object({ a: NUMBER, b: REFERENCE }, { ...GROUP, ...DEFINITIONS }),
      initial: { a: 1 },
      steps: [{ merge: { a: 2 } }, { merge: { b: 3 } }],
    },
    beside('opens | virtualGroup', ...CONDITIONS),
  ],
  [
    {
      name: 'an object-or-list field and a reference',
      schema: object({ u: MIXED, b: REFERENCE }, DEFINITIONS),
      initial: { u: [1, 2] },
      steps: [{ merge: { u: { x: 3 } } }, { merge: { u: [4] } }],
    },
    beside('opens | array', ...CONDITIONS),
  ],
  [
    {
      name: 'a group alone',
      schema: object({ a: NUMBER, b: NUMBER }, GROUP),
      initial: {},
      steps: [],
    },
    beside('virtualGroup | opens', ...OPENING),
  ],
  [
    {
      name: 'a condition',
      schema: object({
        on: NUMBER,
        box: object(
          { x: { ...NUMBER, default: 5 } },
          { controls: { active: '../on === 1' } },
        ),
      }),
      initial: { on: 1 },
      steps: [{ merge: { on: 0 } }, { merge: { on: 1 } }],
    },
    beside('opens | virtualGroup', 'a group'),
  ],
  [
    {
      name: 'a handler that writes a list',
      schema: object({
        go: NUMBER,
        rows: { type: 'array', items: object({ x: NUMBER }) },
      }),
      initial: { rows: [{ x: 1 }] },
      steps: [{ merge: { go: 1 } }, { merge: { go: 2 } }],
      inject: {
        '#/properties/go': [
          { when: 1, write: { '/rows': { give: [{ x: 7 }, { x: 8 }] } } },
          { when: 2, write: { '/rows': { give: [] } } },
        ],
      },
    },
    {},
  ],
  [
    {
      name: 'rows that are the definition again',
      schema: object(
        { rows: { type: 'array', items: REFERENCE } },
        {
          $defs: {
            T: object({ x: NUMBER, rows: { type: 'array', items: REFERENCE } }),
          },
        },
      ),
      initial: { rows: [{ x: 1, rows: [{ x: 2 }] }] },
      steps: [{ insert: ['rows', 0, { x: 3 }] }, { merge: { rows: [] } }],
    },
    {},
  ],
  [
    {
      name: 'rows a condition that throws names once more',
      schema: object(
        {
          on: NUMBER,
          rows: {
            type: 'array',
            items: {
              allOf: [
                REFERENCE,
                { ...REFERENCE, controls: { active: '(/on).a.b === 1' } },
              ],
            },
          },
        },
        { $defs: { T: object({ x: NUMBER }) } },
      ),
      initial: { rows: [{ x: 1 }] },
      steps: [{ merge: { on: 1 } }, { push: ['rows', { x: 3 }] }],
    },
    beside('opens | virtualGroup', 'a group'),
  ],
];

describe.each(FORMS)('$name', (form, expected) => {
  it('shows and tells the same beside each declaration that has nothing to do with it', () => {
    const alone = playInDetail(form);
    const pairs: Pairs = {};
    for (const name of Object.keys(UNRELATED_DECLARATIONS) as UnrelatedName[]) {
      const comparison = createPlayComparison();
      const given = playInDetail(addUnrelatedDeclaration(form, name));
      comparePlays(
        comparison,
        form,
        alone,
        typeof given === 'string' ? given : omitUnrelated(given),
      );
      expect({ [name]: comparison.different }).toEqual({ [name]: [] });
      expect(comparison.failed).toEqual({});
      const [pair] = Object.keys(comparison.refused);
      if (pair) pairs[name] = pair;
    }
    expect(pairs).toEqual(expected);
  });
});
