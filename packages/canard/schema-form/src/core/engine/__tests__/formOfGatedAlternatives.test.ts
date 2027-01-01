import { expect, it } from 'vitest';

import { type FieldNode, buildFieldNodeTree, mountFieldNode, setContext } from '@/schema-form/core/surface';

/** A form that is one of its alternatives itself shows what a field with the same schema shows (`buildNodes/DETAIL.md`, "폼 자신의 자리"). */

const TEXT = { type: 'string' };
const NUMBER = { type: 'number' };
const ROWS = { items: NUMBER };
const NAMES = { properties: { x: NUMBER } };
const when = (piece: object) => ({ ...piece, controls: { active: '(@).on === true' } });

const open = (jsonSchema: object, value: unknown, context: object): FieldNode => {
  const root = buildFieldNodeTree({ jsonSchema, context } as never) as unknown as FieldNode;
  mountFieldNode(root as never, value as never);
  return root;
};
const look = ({ type, strategy, value, children }: FieldNode) => [type, strategy, value, children?.map(({ name }) => name)];

it.each([
  ['a list', { anyOf: [TEXT, when({ type: 'array', ...ROWS })] }, [9], ['array', 'branch', [9], ['0']]],
  ['an object', { oneOf: [when({ type: 'object', ...NAMES }), TEXT] }, { x: 9 }, ['object', 'branch', { x: 9 }, ['x']]],
  ['rows', { anyOf: [TEXT, when(ROWS)] }, [9], ['array', 'branch', [9], ['0']]],
])('shows %s that a condition gives beside a text', (_, schema, value, shown) => {
  expect(look(open(schema, value, { on: true }))).toEqual(shown);
  const form = open({ type: 'object', properties: { p: schema } }, { p: value }, { on: true });
  expect(look(form.find('/p') as FieldNode)).toEqual(shown);
});

it.each([
  [[9], ['union', 'branch', [9], ['0']]],
  [9, ['union', 'terminal', 9, undefined]],
])('shows the kind of %j while a condition gives a list and a number beside a text', (value, shown) => {
  const schema = { anyOf: [TEXT, when({ type: ['array', 'number'], ...ROWS })] };
  expect(look(open(schema, value, { on: true }))).toEqual(shown);
});

it('shows the text while the condition of the list is off, and again after it was on', () => {
  const root = open({ anyOf: [TEXT, when({ type: 'array', ...ROWS })] }, 's', {});
  const text = look(root);
  expect(text).toEqual(['string', 'terminal', 's', undefined]);
  setContext(root as never, { on: true });
  root.setValue([9] as never);
  expect(look(root)).toEqual(['array', 'branch', [9], ['0']]);
  setContext(root as never, {});
  root.setValue('s' as never);
  expect(look(root)).toEqual(text);
});

it.each([null, undefined])('shows the text for %j while the condition of the list is off', (value) => {
  const schema = { anyOf: [{ type: ['string', 'null'] }, when({ type: 'array', ...ROWS })] };
  expect(look(open(schema, value, {}))).toEqual(['string', 'terminal', value, undefined]);
});

it('shows a text for null beside rows that its own branch writes', () => {
  const schema = { oneOf: [{ allOf: [TEXT, ROWS] }, when({ type: ['boolean', 'null'] })], allOf: [when(ROWS)] };
  expect(look(open(schema, null, {}))).toEqual(['string', 'terminal', null, undefined]);
});

it('has no list while a condition leaves null alone and the list is off', () => {
  const off = (piece: object) => ({ ...piece, controls: { active: '(@).list === true' } });
  const schema = {
    anyOf: [when({ type: 'null', oneOf: [off({ type: ['array', 'null'], ...ROWS })] }), off({ anyOf: [off({ type: ['number', 'null'] })] })],
    allOf: [off({ type: 'null' }), { enum: [null, 4] }],
  };
  const root = open(schema, undefined, {});
  expect(look(root)).toEqual(['number', 'terminal', undefined, undefined]);
  setContext(root as never, { on: true });
  expect([root.strategy, root.children]).toEqual(['terminal', null]);
});

it('shows a number that one condition gives beside a list that another one gives', () => {
  const schema = { anyOf: [TEXT, when(NUMBER), { type: 'array', ...ROWS, controls: { active: '(@).list === true' } }] };
  expect(look(open(schema, 9, { on: true }))).toEqual(['number', 'terminal', 9, undefined]);
});
