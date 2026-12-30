import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { type FieldNode, SetValueOption } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

const NUMBER = { type: 'number' };
const when = (active: string, piece: object) => ({ controls: { active }, ...piece });
const BRANCH = { properties: { b: { ...NUMBER, default: 9 } } };
const LOADED = { kind: 1, b: 1 };

/** Settings by keyword, with the pieces to which a declaration adds one. */
type Settings = Record<string, unknown> & { allOf?: object[] };

/** A container with a condition that reads what is loaded into it, and its value. */
const INSIDE: Record<string, [Settings, unknown]> = {
  'a condition': [
    { properties: { kind: NUMBER }, allOf: [when('./kind === 1', BRANCH)] },
    LOADED,
  ],
  'a tag': [
    {
      controls: { discriminator: 'kind' },
      anyOf: [{ properties: { kind: { const: 1 }, ...BRANCH.properties } }],
    },
    LOADED,
  ],
  'an if': [
    {
      properties: { kind: NUMBER },
      if: { properties: { kind: { const: 1 } }, required: ['kind'] },
      then: BRANCH,
    },
    LOADED,
  ],
  'a condition in a row': [
    {
      items: { type: 'object', properties: { kind: NUMBER }, allOf: [when('./kind === 1', BRANCH)] },
    },
    [LOADED, { kind: 2 }],
  ],
};
/** What declares the container, and what it is while `g` is 1. */
const DECLARED: Record<string, (own: Settings) => object> = {
  'by itself, under a type that hides it': (own) => ({
    properties: { g: NUMBER, p: { ...own, allOf: [...(own.allOf ?? []), when('/g === 1', { type: 'null' })] } },
  }),
  'by itself, after the type that hides it': (own) => ({
    properties: { g: NUMBER, p: { ...own, allOf: [when('/g === 1', { type: 'null' }), ...(own.allOf ?? [])] } },
  }),
  'by a piece that stays': (own) => ({ properties: { g: NUMBER }, allOf: [when('/g !== 5', { properties: { p: own } })] }),
  'by a piece, beside another one': (own) => ({
    properties: { g: NUMBER },
    allOf: [
      when('/g === 0', { properties: { p: own } }),
      when('/g === 1', { properties: { p: { title: 'other' } } }),
    ],
  }),
};

const CASES = Object.keys(INSIDE).flatMap((inside) =>
  Object.keys(DECLARED).flatMap((declared) => [0, 1].map((g) => ({ inside, declared, g }))),
);

/** No tool of the model asks a reset, so a fresh form with the same data judges it. */
describe('a reset whose conditions read what it loads', () => {
  it.each(CASES)('gives $inside declared $declared what a load gives it, with g = $g', ({ inside, declared, g }) => {
    const [own, loaded] = INSIDE[inside];
    const declare = DECLARED[declared];
    const open = (at: number) =>
      nodeFromJSONSchema({
        jsonSchema: { type: 'object', ...declare(own) } as AuthoredSchema,
        defaultValue: structuredClone({ g: at, p: loaded }) as never,
      }) as FieldNode;
    const turn = (root: FieldNode, to: number) => {
      root.find('/g')!.setValue(to as never);
      return root.outputValue;
    };
    const readTurns = (form: FieldNode) => [form.outputValue, ...[0, 1, 0].map((to) => turn(form, to))];
    const part = open(0);
    turn(part, g);
    part.find('/p')!.resetSubtree();
    const turns = readTurns(part);
    expect(turns).toEqual(readTurns(open(g)));
    if (g === 0) expect(turns[1]).toEqual({ g: 0, p: loaded });

    const form = open(g);
    turn(form, 1 - g);
    form.resetSubtree();
    expect(readTurns(form)).toEqual(readTurns(open(g)));
  });
});

/** Open a form whose fields come by pieces that `g` turns. */
const openPieces = (properties: object, pieces: object[], data: object) =>
  nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties: { g: NUMBER, ...properties }, allOf: pieces } as AuthoredSchema,
    defaultValue: structuredClone(data) as never,
  }) as FieldNode;

describe('a reset asks nothing of what was there before the load', () => {
  const ROW = { properties: { kind: NUMBER }, allOf: [when('./kind === 1', BRANCH)] };

  it.each([['the form', ''], ['the list', '/p']])('gives a row that only a piece declares its loaded names, reset with %s', (_, scope) => {
    const root = openPieces(
      { p: { type: 'array' } },
      [when('/g === 1', { properties: { p: { items: ROW } } })],
      { g: 1, p: [LOADED] },
    );
    expect(root.outputValue).toEqual({ g: 1, p: [LOADED] });
    (scope ? root.find(scope)! : root).resetSubtree();
    expect(root.outputValue).toEqual({ g: 1, p: [LOADED] });
  });

  it('keeps a row under pieces of an object, a list and null', () => {
    const open = () =>
      openPieces(
        {},
        [
          when('/g !== 5', { properties: { p: { properties: {} } } }),
          when('/g === 1', { properties: { p: { items: NUMBER, allOf: [when('/g === 1', { type: 'null' })] } } }),
        ],
        { g: 1, p: [{}] },
      );
    const root = open();
    root.resetSubtree();
    root.find('/g')!.setValue(0 as never);
    // The row belongs to the field that `items` gives, which has left.
    expect(root.outputValue).toEqual({ g: 0, p: [undefined] });
    const fresh = open();
    fresh.find('/g')!.setValue(0 as never);
    expect(root.outputValue).toEqual(fresh.outputValue);
  });

  it('reads nothing below an object that the load makes null', () => {
    const loaded = { g: 1, o: null, v: 5 };
    const root = openPieces(
      { o: { type: ['object', 'null'], properties: { p: NUMBER } } },
      [when('./o/p === undefined', { properties: { v: { ...NUMBER, default: 3 } } })],
      loaded,
    );
    root.find('/o')!.setValue({ p: 2 } as never);
    root.resetSubtree();
    expect(root.outputValue).toEqual(loaded);
  });

  it('leaves what a hidden field beside the part keeps', () => {
    const root = openPieces(
      {},
      [
        when('/g !== 5', { properties: { p: NUMBER } }),
        when('/g === 1', { properties: { u: NUMBER } }),
      ],
      { g: 1, p: 7, u: 1 },
    );
    root.find('/g')!.setValue(0 as never);
    root.setValue({ u: 2 } as never, SetValueOption.Merge);
    root.find('/p')!.resetSubtree();
    expect(root.outputValue).toEqual({ g: 0, p: 7, u: 2 });
    root.find('/g')!.setValue(1 as never);
    expect(root.outputValue).toEqual({ g: 1, p: 7, u: 1 });
  });
});
