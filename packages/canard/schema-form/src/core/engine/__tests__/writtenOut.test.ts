import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import { blueprint } from '../processes/compile';
import { spellShown, writeOut } from './fixtures/writeOut';

/** A definition is one declaration however many ways lead to it, and the form is the one with each way written out. */
const number = { type: 'number' };
const refer = (name: string) => ({ $ref: '#/$defs/' + name });
const when = (active: string, schema: object) => ({ ...schema, controls: { active } });
/**
 * Definitions that lead to each other, whose settings, lists and names differ. The pieces of `E` come last by the reference of `F`
 * and not by its `allOf`, though `E` itself comes last by that one.
 */
const $defs = {
  D: {
    type: 'object',
    title: 'D',
    properties: { v: { ...number, default: 4 } },
    allOf: [{ properties: { q: { ...number, default: 8, title: 'of D' } } }],
    required: ['q'],
  },
  A: {
    type: 'object',
    ...refer('D'),
    allOf: [{ properties: { p: { ...number, default: 7 }, v: { ...number, title: 'of A' } } }],
    required: ['p'],
  },
  B: { type: 'object', ...refer('D') },
  C: {
    type: 'object',
    description: 'C',
    properties: { q: { ...number, default: 6 } },
    allOf: [when('/m === 1', refer('A')), refer('D')],
  },
  E: {
    type: 'object',
    anyOf: [
      when('/m !== 1', refer('D')),
      when('/m !== 2', { ...refer('D'), properties: { v: { ...number, default: 9 } } }),
    ],
  },
  F: {
    type: 'object',
    ...refer('E'),
    allOf: [{ ...refer('E'), properties: { v: { ...number, title: 'of F' } } }],
  },
};
const names = ['A', 'B', 'C', 'D', 'F'];
type Layout = (declared: object) => object;
const layouts: Record<string, readonly [Layout, object]> = {
  'a field': [(declared) => ({ x: declared }), { x: {} }],
  'a row': [(declared) => ({ x: { type: 'array', items: declared } }), { x: [{}] }],
  'a row of a row': [
    (declared) => ({
      x: { type: 'array', items: { type: 'object', properties: { x: { type: 'array', items: declared } } } },
    }),
    { x: [{ x: [{}] }] },
  ],
};
type Root = ReturnType<typeof nodeFromJSONSchema>;
const open = (schema: object, initial: object): Root =>
  nodeFromJSONSchema({
    jsonSchema: { type: 'object', ...schema } as AuthoredSchema,
    defaultValue: initial as never,
  });
/** Read the value of a form, the order of its names and what each field shows. */
const readForm = (root: Root): readonly string[] => {
  const shown: string[] = [];
  const visit = (node: Root): void => {
    shown.push(`${node.path} ${spellShown(Object(node.jsonSchema))}`);
    for (const child of node.children ?? []) visit(child as Root);
  };
  visit(root);
  return [JSON.stringify(root.value), ...shown];
};

describe('a form whose references share their definitions', () => {
  it.each(
    Object.keys(layouts).flatMap((layout) => names.map((first) => [layout, first] as const)),
  )('is the form with every definition written out: %s, first %s', (layout, first) => {
    const [declare, initial] = layouts[layout];
    for (const second of names)
      for (const last of names) {
        const form = {
          properties: { m: number, ...declare(refer(first)) },
          allOf: [
            when('./m === 1', { properties: declare(refer(second)) }),
            { properties: declare(refer(last)) },
          ],
          $defs,
        };
        const [shared, apart] = [form, writeOut(form)].map((schema) =>
          open(schema, { m: 0, ...initial }),
        );
        for (const m of [0, 1, 2, 0]) {
          for (const root of [shared, apart]) root.find('/m')!.setValue(m as never);
          expect(readForm(shared), `${first} ${second} ${last}, m ${m}`).toEqual(readForm(apart));
        }
      }
  });

  it('has a declaration for each piece and not for each way to it', () => {
    // Each definition brings the next one twice, so 2 to the power of the level ways lead to the last one.
    const chain = (levels: number) => ({
      type: 'object',
      properties: { p: refer('D0') },
      $defs: Object.fromEntries(
        Array.from({ length: levels }, (_, level) => [
          'D' + level,
          {
            type: 'object',
            properties: { k: number, ['f' + level]: { ...number, default: level } },
            ...(level + 1 < levels && {
              allOf: [1, 2].map((k) => when(`./k === ${k}`, refer('D' + (level + 1)))),
            }),
          },
        ]),
      ),
    });
    const count = (levels: number) =>
      blueprint(chain(levels) as AuthoredSchema).fragments.length;
    const [few, more, many] = [10, 20, 30].map(count);
    expect(many - more).toBe(more - few);
    const root = open(chain(30), { p: { k: 1 } });
    expect(Object.keys(Object(root.find('/p')!.value))).toHaveLength(31);
    root.find('/p/k')!.setValue(3 as never);
    expect(root.find('/p')!.value).toEqual({ k: 3, f0: 0 });
  });
});
