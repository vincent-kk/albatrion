import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { blueprint } from '../..';
import type { AuthoredSchema } from '../../../../foundations/types/jsonSchema';

const number = { type: 'number' };
const text = { type: 'string' };
const names = { properties: { x: number } };
const rows = { items: number };

/** Read the kinds of the nodes that a field `p` has, in their order. */
const readKinds = (form: object): string[] =>
  blueprint({ type: 'object', ...form } as AuthoredSchema)
    .root.childEntries.filter(({ name }) => name === 'p')
    .map(({ node }) => node.kind);
const field = (p: object) => ({ properties: { p } });

it.each<[string, object, readonly string[]]>([
  ['a branch of literals alone', { oneOf: [{ enum: [1, 2] }] }, ['number']],
  ['a branch that says nothing beside a type', { oneOf: [number, { title: 't' }] }, ['number']],
  ['literals of several kinds beside a type', { oneOf: [number, { enum: ['a', 1] }] }, ['number']],
  ['names in one branch and rows in another', { oneOf: [names, rows] }, ['object', 'array']],
  ['names and rows in one declaration', { ...names, ...rows }, ['object', 'array']],
  ['names beside literals of a branch', { ...names, oneOf: [{ enum: [1] }] }, ['object']],
])('takes the nodes of a field from %s', (_, p, kinds) => {
  expect(readKinds(field(p))).toEqual(kinds);
});

it.each<[string, object, readonly string[]]>([
  ['shares one', { ...field(number), anyOf: [field({ type: ['number', 'string'] })] }, ['number']],
  ['only implies another', { ...field(number), anyOf: [field({ enum: ['a'] })] }, ['number']],
  // Nothing can stand in the field, which reports that itself.
  ['excludes another branch', { ...field({ type: ['number', 'string'] }), anyOf: [field(number)], oneOf: [field(text)] }, ['union']],
])('opens a field where a branch %s of the types', (_, form, kinds) => {
  expect(readKinds(form)).toEqual(kinds);
});

it.each<[string, object, string]>([
  ['of a branch', { ...field(number), anyOf: [field(text)] }, '#/anyOf/0/properties/p'],
  ['of branches alone', { anyOf: [field(number), field(text)] }, '#/anyOf/1/properties/p'],
])('refuses stated types %s that leave none', (_, form, schemaPath) => {
  expect(() => readKinds(form)).toThrow(
    expect.objectContaining({
      code: FormErrorCode.SharedNodeKindConflict,
      details: expect.objectContaining({ schemaPath }),
    }),
  );
});

it.each<[string, object, string]>([
  ['names', names, 'object'],
  ['rows', rows, 'array'],
  ['literals of a branch', { oneOf: [{ enum: [1, 2] }] }, 'number'],
])('takes the kind of the form itself from %s', (_, form, kind) => {
  expect(blueprint(form as AuthoredSchema).root.kind).toBe(kind);
});
