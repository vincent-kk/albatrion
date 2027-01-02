import { describe, expect, it } from 'vitest';

import {
  type FieldNode,
  SetValueOption,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';
import { active, number, object } from './fixtures/schemaPieces';

/** A number that writes what it is told when it becomes 1. */
const writer = (writes: object) => ({
  ...number,
  controls: { inject: (value: unknown) => (value === 1 ? writes : undefined) },
});
const form = (properties: object, allOf: readonly object[] = []) =>
  object(properties, { allOf }) as AuthoredSchema;
const show = (schema: AuthoredSchema, initial: object, ...inputs: Input[]) =>
  replayInputs(schema, initial, inputs).outputs.at(-1);
const withDefault = { properties: { x: { ...number, default: 8 } } };

/** Every value is the answer of the Lean model. */
describe('the place that a value chooses at an address of several types', () => {
  it('is none for an object where the types take a number or a list', () => {
    const schema = form({ c: writer({ '/h': undefined }) }, [
      { properties: { h: { type: ['number', 'array'] } } },
    ]);
    expect(show(schema, { h: 7 }, { set: ['/c', 1] })).toEqual({ c: 1 });
  });

  it('gives the names their defaults where a list came for a text or an object', () => {
    const schema = form({ a: number }, [
      {
        ...active('/a === 1'),
        properties: { p: { type: ['string', 'object'] } },
      },
      { ...active('/a === 1'), properties: { p: withDefault } },
    ]);
    expect(show(schema, { a: 1, p: [1] })).toEqual({ a: 1, p: { x: 8 } });
  });

  it.each([
    ['a number', 5],
    ['a list', [1]],
  ])(
    'is asked for again once %s that a handler gave a hidden field is dropped',
    (_title, given) => {
      const schema = form({ a: number, v: writer({ '/p': given }) }, [
        { properties: { p: { items: number } } },
        { properties: { p: { ...withDefault, ...active('/a === 0') } } },
      ]);
      expect(
        show(schema, { a: 1 }, { set: ['/v', 1] }, { set: ['/a', 0] }),
      ).toEqual({ a: 0, v: 1, p: { x: 8 } });
    },
  );

  it('is that of the names that return, whatever a handler gave', () => {
    const schema = form({
      a: writer({ '/a': 0, '/p': '7' }),
      p: {
        allOf: [
          { type: 'array', ...active('/a === 1') },
          { type: ['string', 'object'], properties: { x: number } },
        ],
      },
    });
    expect(show(schema, { p: { x: 1 } }, { set: ['/a', 1] })).toEqual({
      a: 0,
      p: { x: 1 },
    });
  });

  it('lets a default that takes the place of a list bring the defaults of its names', () => {
    const schema = form({
      v: writer({ '/p': [[]] }),
      p: { items: { allOf: [{ items: number }, { default: {} }, withDefault] } },
    });
    expect(show(schema, {}, { set: ['/v', 1] })).toEqual({
      v: 1,
      p: [{ x: 8 }],
    });
  });

  it('ends the entrance of a name that begins to apply while a text shows', () => {
    const root = buildFieldNodeTree({
      jsonSchema: form({ a: number, u: writer({ '/p/q': 9 }) }, [
        { properties: { p: { type: ['string', 'object'] } } },
        { ...active('/a === 0'), properties: { p: { type: 'array' } } },
        { properties: { p: withDefault } },
      ]),
      defaultValue: { a: 0, p: '7' },
    }) as FieldNode;
    expect(() => mountFieldNode(root)).toThrow('conflict');
    root.setValue({ u: 1, a: 1 }, SetValueOption.Merge);
    expect(root.outputValue).toEqual({ a: 1, u: 1, p: { q: 9 } });
  });

  it('hands on what a handler wrote at a name that holds a list or an object', () => {
    const schema = form({ v: writer({ '/p/z/0': 9 }), w: writer({ '/b': 0 }) }, [
      { properties: { p: { properties: { z: { items: number } } } } },
      {
        properties: {
          p: {
            properties: { z: { properties: { k: number } } },
            ...active('/b === 0'),
          },
        },
      },
    ]);
    expect(
      show(schema, {}, { merge: { p: '7' } }, { merge: { v: 1, w: 1 } }),
    ).toEqual({ v: 1, w: 1, b: 0, p: { z: { 0: 9 } } });
  });
});
