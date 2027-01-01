import { expect, it } from 'vitest';

import { buildFieldNodeTree, isFieldNodeDetached, mountFieldNode, setContext } from '../../../../../../surface';
import type { FieldNode } from '../../../../../../surface';

/** The rule of `prepare/DETAIL.md`: a field of several kinds is edited whole while no declaration that applies gives it children. */

/** Open a form with the field `p`. */
const open = (p: object, value: object): FieldNode => {
  const root = buildFieldNodeTree({
    jsonSchema: { type: 'object', properties: { on: { type: 'boolean' }, p } },
  } as Parameters<typeof buildFieldNodeTree>[0]) as unknown as FieldNode;
  mountFieldNode(root as never, value as never);
  return root;
};

const readLayout = (root: FieldNode) => {
  const { type, strategy, children, value } = root.find('/p')!;
  return [type, strategy, children?.map(({ name }) => name) ?? null, value];
};

it.each([
  [['object', 'string'], { a: 1 }],
  [['object', 'string'], 'text'],
  [['object', 'string'], undefined],
  [['array', 'string'], [1]],
  [['object', 'array'], { a: 1 }],
  [['object', 'array'], [1]],
  [['array', 'string'], [], { items: false }],
])('edits a field of the types %j without children whole with the value %j', (type, p, keywords: object = {}) => {
  expect(readLayout(open({ type, ...keywords }, { p }))).toEqual(['union', 'terminal', null, p]);
});

it.each([
  ['names', { properties: { x: { type: 'number' } } }, { y: 1 }, ['x']],
  ['rows', { items: { type: 'number' } }, [], []],
])('divides it while a condition gives it %s', (_, piece, p, names) => {
  const root = open(
    {
      type: ['object', 'array', 'string'],
      allOf: [{ controls: { active: '../on' }, ...piece }],
    },
    { on: false, p },
  );
  const field = root.find('/p');
  const whole = ['union', 'terminal', null, p];
  const divided = ['union', 'branch', names, p];
  expect(readLayout(root)).toEqual(whole);
  root.find('/on')!.setValue(true as never);
  expect(readLayout(root)).toEqual(divided);
  root.find('/on')!.setValue(false as never);
  expect(readLayout(root)).toEqual(whole);
  expect(root.find('/p')).toBe(field);
});

it.each([
  [['number', 'object'], null],
  [['object', 'number'], null],
  [['object', 'number'], undefined],
  [['object', 'number'], 'text'],
  [['array', 'number'], null],
  [['object', 'number', 'null'], null, 'null'],
])('leaves the place of a container once the types %j take none, with the value %j', (type, p, left = 'number') => {
  const root = open(
    {
      type: 'array',
      items: {
        type,
        properties: { x: { type: 'number' } },
        items: { type: 'number' },
        allOf: [{ controls: { active: '#/on' }, type: left }],
      },
    },
    { on: false, p: [p] },
  );
  root.find('/on')!.setValue(true as never);
  const { type: kind, strategy, children, isMisfit } = root.find('/p/0')!;
  expect([kind, strategy, children, isMisfit]).toEqual(['union', 'terminal', null, p === 'text']);
});

it.each(['anyOf', 'oneOf'])('shows a field whose alternatives in %s give its kinds while a condition leaves null alone', (keyword) => {
  const number = { type: 'number' };
  const kinds = [
    [['object', 'number', 'null'], ['array', 'number', 'null']],
    [['object', 'null'], ['array', 'null']],
    [['object', 'null'], ['number', 'null']],
  ];
  const layouts = kinds.flatMap(([first, second]) =>
    [{}, { properties: { x: number } }].map((names) => {
      const root = open(
        {
          [keyword]: [
            { type: first, ...names },
            { type: second, ...('properties' in names && { items: number }) },
          ],
          allOf: [{ controls: { active: '../on' }, type: 'null' }],
        },
        { on: false, p: null },
      );
      root.find('/on')!.setValue(true as never);
      return readLayout(root);
    }),
  );
  const whole = (type: string) => [type, 'terminal', null, null];
  expect(layouts).toEqual([
    whole('union'),
    whole('union'),
    whole('object'),
    ['object', 'branch', [], null],
    whole('number'),
    whole('number'),
  ]);
});

it('keeps an object of a sole kind divided, although it declares no children', () => {
  expect(readLayout(open({ type: ['object', 'null'] }, { p: { a: 1 } }))).toEqual(['object', 'branch', [], { a: 1 }]);
});

it.each([
  [{ type: ['object', 'string'] }, undefined],
  [{ type: ['array', 'string'] }, undefined],
  [{ type: ['object', 'array'] }, undefined],
  [{ type: ['object', 'string'], properties: { x: { type: 'number' } } }, {}],
])('starts a form %j that has no data with the value %j', (jsonSchema, value) => {
  const root = buildFieldNodeTree({ jsonSchema } as Parameters<typeof buildFieldNodeTree>[0]);
  mountFieldNode(root);
  expect([root.value, root.outputValue]).toEqual([value, value]);
});

it.each([
  [['number', 'string'], 'number', 7],
  [['number', 'string', 'null'], 'number', 's'],
  [['string', 'boolean'], 'string', true],
])('keeps the form itself while a condition narrows its types %j to %s, with the value %j', (type, left, value) => {
  const root = buildFieldNodeTree({
    jsonSchema: {
      anyOf: [{ type }],
      allOf: [{ controls: { active: '(@).on === true' }, type: left }],
    },
    context: { on: false },
  } as Parameters<typeof buildFieldNodeTree>[0]);
  mountFieldNode(root, value as never);
  setContext(root, { on: true });
  expect([isFieldNodeDetached(root), root.type]).toEqual([false, left]);
  setContext(root, { on: false });
  expect([isFieldNodeDetached(root), root.type, root.value]).toEqual([false, 'union', value]);
});

it.each([
  ['a scalar that is off', 'false', ['object', 'branch', [], null]],
  ['a scalar that is on', '../on', ['number', 'terminal', null, null]],
])('leaves null to the node of an alternative that applies, beside %s', (_, active, layout) => {
  const alternatives = [
    { type: ['object', 'null'], properties: { x: { type: 'number' } } },
    { type: ['number', 'null'], controls: { active } },
  ];
  for (const anyOf of [alternatives, [...alternatives].reverse()]) {
    const root = open(
      { anyOf, allOf: [{ controls: { active: '../on' }, type: 'null' }] },
      { on: false, p: null },
    );
    root.find('/on')!.setValue(true as never);
    expect(readLayout(root)).toEqual(layout);
  }
});

it('leaves null to the alternative that is on, not to one that is off and shares a declaration with it', () => {
  const root = open(
    {
      anyOf: [
        { type: ['number', 'null'], controls: { active: 'false' } },
        { properties: {} },
        { type: ['string', 'null'], controls: { active: '../on' } },
      ],
      allOf: [{ controls: { active: '../on' }, type: 'null' }],
    },
    { on: false, p: null },
  );
  root.find('/on')!.setValue(true as never);
  expect(readLayout(root)).toEqual(['string', 'terminal', null, null]);
});

it('keeps the input of a form while a condition leaves null alone to the text that applies', () => {
  const root = buildFieldNodeTree({
    jsonSchema: {
      anyOf: [{ properties: {} }, { type: ['string', 'null'], controls: { active: '(@).text === true' } }],
      allOf: [{ controls: { active: '(@).none === true' }, type: 'null' }],
    },
    context: { text: false, none: false },
  } as Parameters<typeof buildFieldNodeTree>[0]);
  mountFieldNode(root, null as never);
  setContext(root, { text: true, none: false });
  const shown = [root.type, root.strategy, root.children];
  setContext(root, { text: true, none: true });
  expect([root.type, root.strategy, root.children]).toEqual(shown);
  expect(shown).toEqual(['string', 'terminal', null]);
});

it.each([
  ['a list', { anyOf: [{ type: ['array', 'null'], items: { type: 'number' } }] }],
  ['an object', { oneOf: [{ type: ['object', 'null'], properties: { x: { type: 'number' } } }] }],
])('keeps a field that is always null while a condition adds an alternative of %s', (_, alternatives) => {
  for (const on of [false, true]) {
    const root = open(
      { type: 'null', allOf: [{ ...alternatives, controls: { active: '../on' } }] },
      { on, p: null },
    );
    root.find('/on')!.setValue(!on as never);
    expect(readLayout(root)).toEqual(['null', 'terminal', null, null]);
  }
});

it.each([
  ['first', (piece: object, types: object[]) => [piece, ...types]],
  ['last', (piece: object, types: object[]) => [...types, piece]],
])('keeps the node and reports the conflict where a condition adds a type without a node that shares no value %s', (_, arrange) => {
  const piece = { type: ['object', 'array'], controls: { active: '../on' } };
  const types = [
    { type: ['array', 'null'], items: { type: 'number' } },
    { type: ['object', 'null'], properties: { x: { type: 'number' } } },
  ];
  const root = open({ allOf: arrange(piece, types) }, { on: false });
  const former = readLayout(root);
  expect(() => root.find('/on')!.setValue(true as never)).toThrow('Active declarations conflict at /p');
  expect(readLayout(root)).toEqual(former);
});

it('reports the conflict of null and a text, beside alternatives of the piece that states null', () => {
  const alternatives = { type: 'null', oneOf: [{ type: ['array', 'null'], items: { type: 'number' } }] };
  const field = { items: { type: 'number' }, allOf: [{ ...alternatives, controls: { active: '../on' } }, { type: 'string' }] };
  const root = open(field, { on: false, p: 't' });
  expect(() => root.find('/on')!.setValue(true as never)).toThrow('Active declarations conflict at /p');
});

it('keeps the node of several kinds while a condition adds a type that shares no value with it', () => {
  const root = open(
    {
      type: ['object', 'number'],
      properties: { x: { type: 'number' } },
      allOf: [{ type: 'boolean', controls: { active: '../on' } }],
    },
    { on: false, p: { x: 1 } },
  );
  const node = root.find('/p')!;
  expect(() => root.find('/on')!.setValue(true as never)).toThrow('Active declarations conflict at /p');
  expect([root.find('/p') === node, node.type]).toEqual([true, 'union']);
  root.find('/on')!.setValue(false as never);
  expect([root.find('/p') === node, node.type, node.value]).toEqual([true, 'union', { x: 1 }]);
});
