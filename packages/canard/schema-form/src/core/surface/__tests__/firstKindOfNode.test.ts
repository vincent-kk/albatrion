import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { FormErrorCode } from '@/schema-form/errors';
import type { JSONSchema } from '@/schema-form/types';

import { type FieldNode, type ObjectNode, SetValueOption } from '../type';
import { buildFieldNodeTree } from '../utils/binding/buildFieldNodeTree';
import { mountFieldNode } from '../utils/binding/mountFieldNode';

const number = { type: 'number' } as const;
const object = { type: 'object', properties: { c: number } } as const;
const active = { active: '/on === 1' };

/**
 * A position of a list and a field that are always numbers, and objects too while `on` is 1. The template of both lists
 * the object first. In a conflict a node shows the kind that is written first in the schema.
 */
const NUMBERS = {
  '/p/0': {
    type: 'object',
    properties: { on: number, p: { type: 'array', items: number } },
    allOf: [
      {
        controls: active,
        properties: { p: { type: 'array', prefixItems: [object] } },
      },
    ],
  },
  '/p': {
    type: 'object',
    properties: { on: number },
    allOf: [
      { controls: active, properties: { p: object } },
      { properties: { p: number } },
    ],
  },
} as const satisfies Record<string, JSONSchema>;

/** The same two places, which are objects while `on` is 1 and numbers otherwise. */
const SWITCHES = {
  '/p/0': {
    type: 'object',
    properties: { on: number },
    allOf: [
      {
        controls: active,
        properties: { p: { type: 'array', prefixItems: [object] } },
      },
      {
        controls: { active: '/on !== 1' },
        properties: { p: { type: 'array', items: number } },
      },
    ],
  },
  '/p': {
    type: 'object',
    properties: { on: number },
    allOf: [
      { controls: active, properties: { p: object } },
      { controls: { active: '/on !== 1' }, properties: { p: number } },
    ],
  },
} as const satisfies Record<string, JSONSchema>;

/** Read what a node shows of its kind and value. */
const readNode = ({ type, strategy, children, value, isMisfit }: FieldNode) => ({
  type,
  strategy,
  children: children && children.map((child) => child.path),
  value,
  isMisfit,
});
const PLAIN = { type: 'number', strategy: 'terminal', children: null };
const FOUR = { ...PLAIN, value: 4, isMisfit: false };

/** Open a form with the number 4 at a place while `on` is 2. */
const openNumber = (jsonSchema: JSONSchema, path: string) => {
  const root = nodeFromJSONSchema({
    jsonSchema,
    defaultValue: { on: 2, p: path === '/p' ? 4 : [4] },
  }) as FieldNode;
  return { root, read: () => readNode(root.find(path)!) };
};

it.each(Object.entries(NUMBERS))(
  'shows the number at %s before, while and after an object is declared there too',
  (path, schema) => {
    const { root, read } = openNumber(schema, path);
    expect(read()).toEqual(FOUR);

    expect(() => root.find('/on')!.setValue(1)).toThrow(
      expect.objectContaining({ code: FormErrorCode.SharedNodeConflict }),
    );
    const conflict = {
      ...(path === '/p'
        ? { type: 'object', strategy: 'branch', children: [] }
        : PLAIN),
      value: undefined,
      isMisfit: true,
    };
    expect(read()).toEqual(conflict);

    expect(() => root.find(path)!.setValue({ c: 1 } as any)).toThrow(
      expect.objectContaining({ code: FormErrorCode.SharedNodeConflict }),
    );
    expect(read()).toEqual(conflict);

    root.find('/on')!.setValue(2);
    expect(read()).toEqual({ ...PLAIN, value: undefined, isMisfit: true });
    root.find(path)!.setValue(4);
    expect(read()).toEqual(FOUR);
  },
);

it.each(Object.entries(SWITCHES))(
  'shows an object and its children at %s in place of the number, and the number again',
  (path, schema) => {
    const { root, read } = openNumber(schema, path);
    expect(read()).toEqual(FOUR);

    root.find('/on')!.setValue(1);
    const shown = {
      type: 'object',
      strategy: 'branch',
      children: [path + '/c'],
    };
    expect(read()).toEqual({ ...shown, value: undefined, isMisfit: true });
    root.find(path)!.setValue({ c: 1 } as any);
    expect(read()).toEqual({ ...shown, value: { c: 1 }, isMisfit: false });

    root.find('/on')!.setValue(2);
    expect(read()).toEqual({ ...PLAIN, value: undefined, isMisfit: true });
  },
);

it('shows a root as a number before and after a first load that fails, with an object declared before it', () => {
  const jsonSchema = {
    allOf: [{ controls: { active: '@.user.on === 1' }, ...object }, number],
  } as JSONSchema;
  const root = buildFieldNodeTree({ jsonSchema }) as FieldNode;
  expect(readNode(root)).toMatchObject(PLAIN);
  expect(() => mountFieldNode(root)).toThrow(
    expect.objectContaining({ code: FormErrorCode.ExpressionThrew }),
  );
  expect(readNode(root)).toMatchObject(PLAIN);
});

it('keeps the number at a position when an input that would show an object there is discarded', () => {
  const { allOf, properties } = SWITCHES['/p/0'];
  const count = (other: string) => ({
    type: 'number',
    controls: { derived: `../k === 1 ? (../${other} ?? 0) + 1 : undefined` },
  });
  const { root, read } = openNumber(
    {
      type: 'object',
      properties: { ...properties, k: number, a: count('b'), b: count('a') },
      allOf,
    } as JSONSchema,
    '/p/0',
  );
  expect(() => (root as ObjectNode).setValue({ on: 1, k: 1 }, SetValueOption.Merge)).toThrow(
    /budget/,
  );
  expect(read()).toEqual(FOUR);
});
