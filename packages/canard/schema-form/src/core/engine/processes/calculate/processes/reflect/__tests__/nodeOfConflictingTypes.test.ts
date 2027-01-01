import { expect, it } from 'vitest';

import type { FieldNode } from '../../../../../../surface';
import { openFieldForm } from './fixtures/openFieldForm';

/**
 * Which node shows a field while the types that apply share no value: the one that it has without the types that give way
 * (`prepare/DETAIL.md`).
 */

const number = { type: 'number' };

/** A piece of the field that applies while the named neighbour is true. */
const when = (name: string, piece: object) => ({ ...piece, controls: { active: `../${name} === true` } });

/** Read what the input of the field is chosen by. */
const readShown = (root: FieldNode) => {
  const { type, strategy, schemaType } = root.find('/p')!;
  return [type, strategy, schemaType];
};

/** Read the types that the schema of the field names, without null. */
const readTypes = (root: FieldNode): string =>
  [(root.find('/p')!.jsonSchema as { type?: string | string[] }).type ?? []].flat().filter((name) => name !== 'null').join();

/** Turn a neighbour of the field on or off; tell whether the form reports a conflict of types. */
const turn = (root: FieldNode, name: string, value: boolean): boolean => {
  try {
    root.find('/' + name)!.setValue(value as never);
    return false;
  } catch (error) {
    expect(String(error)).toContain('Active declarations conflict at /p');
    return true;
  }
};

it.each([
  [
    'the union of an object and a number beside a structure',
    { properties: {}, items: number, allOf: [when('hold', { type: ['object', 'number'] }), when('on', { type: 'string' })] },
    4,
    'object,number',
  ],
  ['a text below a piece of null alone', { allOf: [when('on', { type: 'null' }), { type: 'string' }] }, 's', 'string'],
  [
    'a number that two pieces leave together',
    { allOf: [when('hold', { type: ['array', 'number'] }), when('hold', number), when('on', { type: 'string' })] },
    4,
    // The schema names the types as the first declaration that stays states them.
    'array,number',
  ],
  ['a list of several kinds', { allOf: [when('hold', { type: ['array', 'number'], items: number }), when('on', { type: 'string' })] }, [4], 'array,number'],
  ['the number of several kinds', { allOf: [when('hold', { type: ['array', 'number'], items: number }), when('on', { type: 'string' })] }, 4, 'array,number'],
  [
    'an integer that a number leaves',
    { allOf: [when('hold', { type: ['array', 'number'] }), { type: ['integer', 'object'] }, when('on', { type: 'boolean' })] },
    4,
    'array,number',
  ],
  [
    'a number that the list beside it takes as well',
    { allOf: [when('hold', { type: ['array', 'number'] }), when('hold', { type: ['integer', 'array'] }), when('on', { type: 'boolean' })] },
    4,
    'array,number',
  ],
  [
    'a list of three kinds, named in full',
    { items: number, allOf: [when('hold', { type: ['object', 'array', 'number'] }), when('on', { type: 'string' })] },
    [7],
    'object,array,number',
  ],
  [
    'a number without a value beside rows',
    { items: number, allOf: [when('hold', { type: ['array', 'number'] }), when('hold', number), when('on', { type: 'string' })] },
    undefined,
    'array,number',
  ],
])('keeps the node, its input and its value: %s', (_, p, value, types) => {
  const root = openFieldForm(p, { hold: true, on: false, p: value });
  const node = root.find('/p');
  const shown = readShown(root);
  expect(turn(root, 'on', true)).toBe(true);
  expect(readShown(root)).toEqual(shown);
  expect(readTypes(root)).toBe(types);
  expect(root.find('/p')).toBe(node);
  expect(turn(root, 'on', false)).toBe(false);
  expect([root.find('/p') === node, node!.value]).toEqual([true, value]);
});

it.each([
  ['nothing else', {}],
  ['field names', { properties: { x: number } }],
  ['rows', { items: number }],
  ['field names and rows', { properties: { x: number }, items: number }],
  ['empty field names and rows', { properties: {}, items: number }],
])('shows the same as the form without the later type, beside %s', (_, structure) => {
  const lists = [['array'], ['object'], ['number'], ['string'], ['array', 'number'], ['object', 'number'], ['object', 'array'], ['object', 'string'], ['number', 'string', 'null']];
  const values = { array: [4], object: { x: 1 }, number: 4, string: 's', null: null };
  for (const first of lists)
    for (const second of lists.filter((list) => !list.some((name) => first.includes(name))))
      for (const name of first as (keyof typeof values)[]) {
        const p = { ...structure, allOf: [when('hold', { type: first }), when('on', { type: second })] };
        const root = openFieldForm(p, { hold: true, on: false, p: values[name] });
        const label = [first, second, name].join(' / ');
        const node = root.find('/p');
        const shown = readShown(root);
        expect([label, turn(root, 'on', true), readShown(root), root.find('/p') === node]).toEqual([label, true, shown, true]);
        // The order in which the conditions turn on tells nothing.
        turn(root, 'hold', false);
        turn(root, 'hold', true);
        expect([label, readShown(root)]).toEqual([label, shown]);
      }
});

it.each(['oneOf', 'anyOf'])('keeps the type that is written first in a branch of %s around the field', (keyword) => {
  const root = openFieldForm(
    { type: 'object', [keyword]: [{ properties: { p: { type: 'number', allOf: [{ type: 'string', controls: { active: '/on' } }] } } }] },
    { on: false, p: { p: 4 } },
  );
  const node = root.find('/p/p');
  expect(() => root.find('/on')!.setValue(true as never)).toThrow('Active declarations conflict at /p/p');
  expect([root.find('/p/p') === node, node!.type]).toEqual([true, 'number']);
  root.find('/on')!.setValue(false as never);
  expect([root.find('/p/p') === node, node!.value]).toEqual([true, 4]);
});

it('shows a number in the place of an integer that another piece gives, while its type conflicts with the alternatives', () => {
  const p = {
    oneOf: [{ type: 'string' }, { type: 'null' }],
    allOf: [when('hold', { type: 'integer' }), when('on', { type: ['object', 'boolean', 'number'] })],
  };
  const root = openFieldForm(p, { on: false, hold: false });
  expect(turn(root, 'on', true)).toBe(true);
  // The object has no node here. The number and the switch have the place of the integer, in a node of several kinds.
  expect([root.find('/p')?.type, root.find('/p')?.schemaType]).toEqual(['union', expect.arrayContaining(['number'])]);
});

it.each([[['object', 'null'], 'object'], [['array', 'null'], 'array']])('shows %j in a conflict with its alternatives, not the number that a literal implies', (type, shown) => {
  const p = { oneOf: [{ type: 'number' }, { type: 'boolean' }], allOf: [when('on', { enum: [5] }), when('on', { type })] };
  for (const value of [null, undefined]) {
    const root = openFieldForm(p, { on: false, p: value });
    expect(turn(root, 'on', true)).toBe(true);
    expect(root.find('/p')?.type).toBe(shown);
  }
});
