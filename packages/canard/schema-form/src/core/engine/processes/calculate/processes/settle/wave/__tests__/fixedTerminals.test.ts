import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { ArrayNode, FieldNode } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { replayInputs } from './fixtures/replayInputs';
import { active, list, number, object } from './fixtures/schemaPieces';

const terminal = { options: { terminal: true } };
const names = { x: { ...number, default: 8 }, y: number };

/** Every value is the answer of the Lean model; the boundary table holds the full product (`one-input`). */
describe('a container that one input edits whole', () => {
  it.each([
    ['its own declaration', { ...object(names), ...terminal }],
    ['a piece beside it', { ...object(names), allOf: [terminal] }],
  ])('keeps its value as it comes where %s asks for it', (_by, p) => {
    const schema = object({ p }) as AuthoredSchema;
    const { outputs } = replayInputs(schema, { p: { x: '1', z: 2 } }, [
      { set: ['/p', { y: '3' }] },
    ]);
    // A field for each name would read numbers, and give `x` its default.
    expect(outputs).toEqual([{ p: { x: '1', z: 2 } }, { p: { y: '3' } }]);
  });

  it('is read and written below by a formula and a handler', () => {
    const schema = object({
      u: {
        ...number,
        controls: {
          inject: (value: unknown) => (value === 1 ? { '/p/x': 9 } : undefined),
        },
      },
      p: { ...object(names), ...terminal },
      below: { ...number, controls: { derived: '/p/x' } },
    }) as AuthoredSchema;
    const { outputs } = replayInputs(schema, { u: 0, p: { x: 1, z: 2 } }, [
      { set: ['/u', 1] },
    ]);
    expect(outputs).toEqual([
      { u: 0, p: { x: 1, z: 2 }, below: 1 },
      { u: 1, p: { x: 9, z: 2 }, below: 9 },
    ]);
  });

  it.each([
    ['an object', object(names), {}],
    ['a list', list(number), []],
  ])('starts as %s that is empty in a row without a value', (_kind, row, empty) => {
    const schema = object({ r: list({ ...row, ...terminal }) }) as AuthoredSchema;
    const { outputs } = replayInputs(schema, { r: [] }, [{ push: ['/r'] }]);
    expect(outputs.at(-1)).toEqual({ r: [empty] });
  });

  it('is read below by the positions of its list, without those it trims at its end', () => {
    const schema = object({
      p: {
        ...list(number),
        options: { terminal: true, omitTrailingEmpty: true },
      },
      second: { ...number, controls: { derived: '/p/1' } },
      spelled: { ...number, controls: { derived: '/p/01' } },
      q: { ...number, default: 7, ...active('/p/1 === null') },
      w: {
        type: 'string',
        controls: { derived: "/p/1 === null ? 'yes' : 'no'" },
      },
    }) as AuthoredSchema;
    const { outputs } = replayInputs(schema, { p: [1, null] }, [
      { set: ['/p', [1, 2]] },
      { set: ['/p', [1, null]] },
    ]);
    // A formula that finds nothing leaves what it gave before.
    expect(outputs).toEqual([
      { p: [1], w: 'no' },
      { p: [1, 2], second: 2, w: 'no' },
      { p: [1], second: 2, w: 'no' },
    ]);
  });

  it.each([
    ['object', {}],
    ['array', []],
  ])('reads as an empty %s at the root of a form that was given no data', (type, empty) => {
    const jsonSchema = { type, ...terminal } as AuthoredSchema;
    const root = nodeFromJSONSchema({ jsonSchema }) as FieldNode;
    expect([root.value, root.outputValue, root.source]).toEqual([empty, empty, undefined]);
    root.setValue(empty as never);
    root.setValue(undefined as never);
    expect(root.outputValue).toBeUndefined();
    root.resetSubtree();
    expect(root.outputValue).toEqual(empty);
  });

  it('becomes a list by a push where it shows none, and no other verb touches it', () => {
    const jsonSchema = object({
      p: { type: 'array', items: number, ...terminal },
    }) as AuthoredSchema;
    const { root } = replayInputs(jsonSchema, { p: 17 }, []);
    const p = root.find('/p') as ArrayNode;
    expect(p.pop()).toBeUndefined();
    expect(p.source).toBe(17);
    expect(p.push(5)).toBe(1);
    expect(root.outputValue).toEqual({ p: [5] });
  });

  it('is looked for below a row that comes back in itself under a condition', () => {
    const node = { $ref: '#/$defs/node' };
    const open = (leaf: object, items: object = object({ k: number })) =>
      nodeFromJSONSchema({
        jsonSchema: {
          ...object({ r: { type: 'array', prefixItems: [node], items } }),
          $defs: {
            node: {
              ...object({ k: number, leaf }),
              // Each way in binds the conditions of the definition anew, so no two levels share their edges.
              allOf: [{ ...active('./k === 1'), properties: { all: { type: 'array', items: node } } }],
            },
          },
        } as AuthoredSchema,
        defaultValue: { r: [{ k: 1, all: [{ leaf: { x: 1 } }] }] },
      });
    const leaf = object({ x: number });
    expect(open(leaf).find('/r/0/all/0/leaf/x')?.value).toBe(1);
    expect(() => open({ ...leaf, ...terminal })).toThrow('options.terminal');
    // Rows that refer to one definition are laid out alike, so no value has to be divided.
    const alike = open({ ...leaf, ...terminal }, node);
    expect(alike.find('/r/0/all/0/leaf')?.strategy).toBe('terminal');
  });

  it('stays whole where a condition asks for what its types give it anyway', () => {
    const schema = object({
      a: number,
      p: {
        type: ['object', 'string'],
        allOf: [{ ...active('/a === 1'), ...terminal }],
      },
      r: {
        type: 'array',
        prefixItems: [{ ...object(names), ...terminal }],
        items: { type: ['object', 'string'] },
      },
    }) as AuthoredSchema;
    const value = { p: { x: '1' }, r: [{ x: '1' }, { x: '2' }] };
    const { outputs } = replayInputs(schema, { a: 0, ...value }, [
      { set: ['/a', 1] },
      { remove: ['/r', 0] },
    ]);
    expect(outputs).toEqual([
      { a: 0, ...value },
      { a: 1, ...value },
      { a: 1, p: { x: '1' }, r: [{ x: '2' }] },
    ]);
  });

  it.each([
    [
      'a condition can divide it',
      { p: { ...object(names), allOf: [{ ...active('/a === 1'), ...terminal }] } },
    ],
    [
      'rows beside it are divided',
      {
        p: {
          type: 'array',
          prefixItems: [{ ...object(names), ...terminal }],
          items: object(names),
        },
      },
    ],
    [
      'a row beside it is divided further below',
      {
        p: {
          type: 'array',
          prefixItems: [object({ q: { ...object(names), ...terminal } })],
          items: object({ q: object(names) }),
        },
      },
    ],
    [
      'the condition belongs to a number that asks for it',
      {
        p: {
          type: ['object', 'number'],
          properties: names,
          allOf: [{ type: 'number', ...active('/a === 1'), ...terminal }],
        },
      },
    ],
  ])('is refused by name while %s', (_why, properties) => {
    const jsonSchema = object({ a: number, ...properties }) as AuthoredSchema;
    expect(() => nodeFromJSONSchema({ jsonSchema })).toThrow('options.terminal');
  });
});
