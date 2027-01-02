import { describe, expect, it } from 'vitest';

import { blueprint } from '../processes/compile';
import { countListSteps } from './fixtures/countListSteps';
import { openForm } from './fixtures/listShown';
import { spellShown, writeOut } from './fixtures/writeOut';

type Schema = Record<string, unknown>;
type AuthoredSchema = Parameters<typeof blueprint>[0];

const number = { type: 'number' };
const refer = (name: string) => ({ $ref: `#/$defs/${name}` });
/** Definitions in a row, `D0` last, each of which leads to the next one in two ways. */
const chain = (
  length: number,
  last: Schema,
  lead: (next: Schema) => Schema,
) => ({
  D0: last,
  ...Object.fromEntries(
    Array.from({ length }, (_, at) => [`D${at + 1}`, lead(refer(`D${at}`))]),
  ),
});
const twice = (next: Schema) => ({ allOf: [next, next] });
const leaf = { ...number, default: 7 };
const holder = { type: 'object', properties: { v: leaf } };
const tagged = {
  controls: { discriminator: 'k' },
  oneOf: [{ properties: { k: { const: 1 } } }],
};

/** Forms in which the ways to `D0` double with every definition before it; each holds 7 at `v`. */
const FAMILIES: Readonly<Record<string, (length: number) => Schema>> = {
  allOf: (length) => ({
    properties: { v: refer(`D${length}`) },
    $defs: chain(length, leaf, twice),
  }),
  'allOf and oneOf by conditions': (length) => ({
    properties: { v: refer(`D${length}`) },
    $defs: chain(length, leaf, (next) => ({
      ...number,
      allOf: [
        { oneOf: [{ controls: { active: '/a !== 1' }, ...next }] },
        { oneOf: [{ controls: { active: '/a !== 2' }, ...next }] },
      ],
    })),
  }),
  'then and else': (length) => ({
    properties: { v: refer(`D${length}`) },
    $defs: chain(length, leaf, (next) => ({
      ...number,
      if: { minimum: 0 },
      then: next,
      else: next,
    })),
  }),
  'two definitions in turns': (length) => ({
    properties: { v: refer(`A${length}`) },
    $defs: {
      ...Object.fromEntries(
        Array.from({ length }, (_, at) => [
          [`A${at + 1}`, { allOf: [refer(`A${at}`), refer(`B${at}`)] }],
          [`B${at + 1}`, { allOf: [refer(`B${at}`), refer(`A${at}`)] }],
        ]).flat(),
      ),
      A0: leaf,
      B0: number,
    },
  }),
  'a tag at the holder': (length) => ({
    ...tagged,
    ...refer(`D${length}`),
    properties: { k: number },
    $defs: chain(length, holder, twice),
  }),
  'a tag that refers to the row': (length) => ({
    ...tagged,
    properties: { k: refer(`D${length}`), v: leaf },
    $defs: chain(length, number, twice),
  }),
  'a tag with two alternatives': (length) => ({
    ...tagged,
    properties: { k: refer(`D${length}`), v: leaf },
    $defs: chain(length, number, (next) => ({ oneOf: [next, next] })),
  }),
};

/** What each definition of a row states, in declarations. */
const STATED: Readonly<Record<keyof typeof FAMILIES, number>> = {
  allOf: 3,
  'allOf and oneOf by conditions': 5,
  'then and else': 3,
  'two definitions in turns': 6,
  'a tag at the holder': 3,
  'a tag that refers to the row': 3,
  'a tag with two alternatives': 3,
};
/** What goes over a list, to search it or to make another one. */
const METHODS = [
  'includes',
  'indexOf',
  'some',
  'every',
  'find',
  'map',
  'flatMap',
  'filter',
] as const;
/** Above what any of these forms looks at with 20 definitions. The count stops there, where doubling work would not end. */
const MOST_AT_TWENTY = 150_000;

/**
 * A definition is one declaration however many ways lead to it, so nothing here meets the limit of repeats. What still does is
 * refused by the name of the definition: a ring whose definitions meet in ever new combinations (`repeatLimit.workload.test.ts`).
 */
describe.each(Object.entries(FAMILIES))(
  'ways that double with every definition, by %s',
  (name, make) => {
    const create = (length: number) => ({ type: 'object', ...make(length) });
    const countDeclarations = (length: number) =>
      new Set(
        blueprint(create(length) as AuthoredSchema).nodes.flatMap(
          ({ declarations }) => declarations,
        ),
      ).size;
    const countSteps = (length: number, limit: number) =>
      countListSteps(() => void openForm(create(length), {}), METHODS, limit);

    it('shows what the form with every way written out shows', () => {
      for (const length of [1, 3, 6]) {
        const form = create(length);
        const [shared, written] = [form, writeOut(form)].map((schema) => {
          const root = openForm(schema, {});
          const shown = spellShown(root.find('/v')!.jsonSchema as Schema);
          return { value: root.value, shown };
        });
        expect(shared.value).toMatchObject({ v: 7 });
        expect(shared, `${length} definitions`).toEqual(written);
      }
    });

    it('opens with the value of the last definition behind 2^40 ways', () => {
      expect(openForm(create(40), {}).value).toMatchObject({ v: 7 });
    });

    it('costs what the definitions state and nothing for their ways', () => {
      const [ten, twenty, forty] = [10, 20, 40].map(countDeclarations);
      expect(twenty - ten).toBe(10 * STATED[name]);
      expect(forty - twenty).toBe(20 * STATED[name]);
      const steps = countSteps(20, MOST_AT_TWENTY);
      // A question that is asked again for each of two ways would take a million times the steps.
      expect(countSteps(40, 4 * steps)).toBeLessThan(4 * steps);
    });
  },
);
