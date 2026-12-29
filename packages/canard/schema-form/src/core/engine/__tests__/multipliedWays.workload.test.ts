import { describe, expect, it } from 'vitest';

import { blueprint } from '../processes/compile';
import { openForm } from './fixtures/listShown';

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

describe.each(Object.entries(FAMILIES))(
  'ways that double with every definition, by %s',
  (_, make) => {
    const open = (length: number) =>
      openForm({ type: 'object', ...make(length) }, {});
    const analyze = (length: number) =>
      blueprint({ type: 'object', ...make(length) } as AuthoredSchema);
    it('opens with the value of the last definition below the limit', () => {
      for (const length of [5, 8])
        expect(open(length).value).toMatchObject({ v: 7 });
      expect(() => analyze(11)).not.toThrow();
    });
    it('is refused by the name of that definition above it, while the ways are written out', () => {
      const refusal = expect.objectContaining({
        code: 'SCHEMA_FORM_ERROR.BUDGET_EXCEEDED',
        details: expect.objectContaining({
          phase: 'compile',
          schemaPath: expect.stringMatching(/^#\/\$defs\/[AD]0$/),
        }),
      });
      // Written out, the longest one has 2^40 ways.
      for (const length of [14, 40])
        expect(() => analyze(length)).toThrow(refusal);
    });
  },
);
