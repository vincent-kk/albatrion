import { expect, it } from 'vitest';

import { buildFieldNodeTree, isFieldNodeDetached, mountFieldNode, setContext } from '../../../../../../surface';
import { openFieldForm } from './fixtures/openFieldForm';
import { readFieldLayout } from './fixtures/readFieldLayout';

/** Which node shows a field while conditions narrow its types, leave null alone or make them conflict (`prepare/DETAIL.md`). */

it.each(['anyOf', 'oneOf'])('shows a field whose alternatives in %s give its kinds while a condition leaves null alone', (keyword) => {
  const number = { type: 'number' };
  const kinds = [
    [['object', 'number', 'null'], ['array', 'number', 'null']],
    [['object', 'null'], ['array', 'null']],
    [['object', 'null'], ['number', 'null']],
  ];
  const layouts = kinds.flatMap(([first, second]) =>
    [{}, { properties: { x: number } }].map((names) => {
      const root = openFieldForm(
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
      return readFieldLayout(root);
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
    const root = openFieldForm(
      { anyOf, allOf: [{ controls: { active: '../on' }, type: 'null' }] },
      { on: false, p: null },
    );
    root.find('/on')!.setValue(true as never);
    expect(readFieldLayout(root)).toEqual(layout);
  }
});

it('leaves null to the alternative that is on, not to one that is off and shares a declaration with it', () => {
  const root = openFieldForm(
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
  expect(readFieldLayout(root)).toEqual(['string', 'terminal', null, null]);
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
    const root = openFieldForm(
      { type: 'null', allOf: [{ ...alternatives, controls: { active: '../on' } }] },
      { on, p: null },
    );
    root.find('/on')!.setValue(!on as never);
    expect(readFieldLayout(root)).toEqual(['null', 'terminal', null, null]);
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
  const root = openFieldForm({ allOf: arrange(piece, types) }, { on: false });
  const former = readFieldLayout(root);
  expect(() => root.find('/on')!.setValue(true as never)).toThrow('Active declarations conflict at /p');
  expect(readFieldLayout(root)).toEqual(former);
});

it('reports the conflict of null and a text, beside alternatives of the piece that states null', () => {
  const alternatives = { type: 'null', oneOf: [{ type: ['array', 'null'], items: { type: 'number' } }] };
  const field = { items: { type: 'number' }, allOf: [{ ...alternatives, controls: { active: '../on' } }, { type: 'string' }] };
  const root = openFieldForm(field, { on: false, p: 't' });
  expect(() => root.find('/on')!.setValue(true as never)).toThrow('Active declarations conflict at /p');
});

it('keeps the node of several kinds while a condition adds a type that shares no value with it', () => {
  const root = openFieldForm(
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

it('keeps the list of the first type while a condition adds a text, although another piece gives the field names', () => {
  const root = openFieldForm(
    {
      properties: { x: { type: 'number' } },
      allOf: [
        { type: ['array', 'number'], items: { type: 'number' } },
        { type: 'string', controls: { active: '../on' } },
      ].map((piece, at) => (at === 0 ? { ...piece, controls: { active: '../list' } } : piece)),
    },
    { list: true, on: false, p: [4] },
  );
  const former = readFieldLayout(root).slice(0, 2);
  expect(() => root.find('/on')!.setValue(true as never)).toThrow('Active declarations conflict at /p');
  expect(readFieldLayout(root).slice(0, 2)).toEqual(former);
});

it.each([
  ['number', 'string', 4],
  ['string', 'number', 't'],
  ['boolean', 'number', true],
  ['number', 'object', 4],
])('keeps the same node of a %s while a condition adds the type %s', (first, second, value) => {
  const root = openFieldForm(
    {
      allOf: [
        { type: first, controls: { active: '../first' } },
        { type: second, controls: { active: '../on' } },
      ],
    },
    { first: true, on: false, p: value },
  );
  const node = root.find('/p')!;
  expect(() => root.find('/on')!.setValue(true as never)).toThrow('Active declarations conflict at /p');
  expect([root.find('/p') === node, node.type]).toEqual([true, first]);
  root.find('/on')!.setValue(false as never);
  expect([root.find('/p') === node, node.value]).toEqual([true, value]);
});

it('shows the list that is written first when its condition turns on beside a number that always applies', () => {
  const root = openFieldForm(
    { allOf: [{ type: 'array', controls: { active: '../on' } }, { type: 'number' }] },
    { on: false, p: 4 },
  );
  expect(root.find('/p')!.type).toBe('number');
  expect(() => root.find('/on')!.setValue(true as never)).toThrow('Active declarations conflict at /p');
  expect(root.find('/p')!.type).toBe('array');
  root.find('/on')!.setValue(false as never);
  expect([root.find('/p')!.type, root.find('/p')!.value]).toEqual(['number', 4]);
});

it.each([
  [['object', 'array', 'number'], ['object', 'number']],
  [['object', 'array', 'number'], ['array', 'number']],
  [['object', 'array'], ['integer', 'object']],
  [['object', 'array', 'number'], ['integer', 'object']],
])('shows a field that %j leaves under a condition beside %j', (first, second) => {
  const types = { object: [{ x: 1 }], array: [[4]], number: [4], integer: [4] };
  const shared = first.filter((name) => second.includes(name) || (name === 'number' && second.includes('integer')));
  for (const pieces of [[first, second], [second, first]])
    for (const value of shared.flatMap((name) => types[name as keyof typeof types] as unknown[])) {
      const root = openFieldForm(
        { allOf: [{ type: pieces[0], controls: { active: '../on' } }, { type: pieces[1] }] },
        { on: true, p: value },
      );
      expect([pieces, root.find('/p')?.value]).toEqual([pieces, value]);
    }
});

it.each([
  ['number', 4, [['object', 'number'], ['array', 'number'], ['object', 'array', 'number']]],
  ['string', 's', [['object', 'string'], ['array', 'string', 'null']]],
])('shows a %s where two conditions leave it of an object or a list', (type, value, lists) => {
  const structures = [{ properties: { x: { type: 'number' } } }, { items: { type: 'number' } }, { properties: {}, items: { type: 'number' } }];
  const when = (piece: object) => ({ ...piece, controls: { active: '../on' } });
  for (const structure of structures)
    for (const list of lists)
      for (const pieces of [[{ type: list }, { type }], [{ type }, { type: list }]]) {
        const root = openFieldForm({ ...structure, allOf: pieces.map(when) }, { on: true, p: value });
        expect([structure, pieces, ...readFieldLayout(root)]).toEqual([structure, pieces, type, 'terminal', null, value]);
      }
});

it('shows a number in the place of a number and a text that another declaration gives', () => {
  const when = (piece: object) => ({ ...piece, controls: { active: '../on' } });
  const pieces = [{ type: ['object', 'number'] }, { type: ['number', 'string'] }].map(when);
  for (const allOf of [pieces, [pieces[1], pieces[0]]]) {
    const root = openFieldForm({ properties: { x: { type: 'number' } }, allOf }, { on: true, p: 4 });
    // A place keeps its kinds, so the node is that of both also while the field takes one of them.
    expect([...readFieldLayout(root), root.find('/p')!.schemaType]).toEqual(['union', 'terminal', null, 4, ['number', 'string']]);
  }
});

it.each([
  ['const', { const: null }],
  ['enum', { enum: [null] }],
])('gives a field that %s makes null another node while a condition states a text, number or switch', (_, literal) => {
  for (const [type, value] of [['string', 's'], ['number', 4], ['boolean', true]] as const) {
    const root = openFieldForm({ ...literal, allOf: [{ type, controls: { active: '../on' } }] }, { on: false, p: null });
    const former = root.find('/p')!;
    expect(former.type).toBe('null');
    root.find('/on')!.setValue(true as never);
    expect([root.find('/p')!.type, isFieldNodeDetached(former as never)]).toEqual([type, true]);
    former.setValue(value as never);
    expect([type, root.find('/p')!.value]).toEqual([type, undefined]);
  }
});

it('spells the type of a field in a row as it does outside of one', () => {
  const when = (type: string[]) => ({ type, controls: { active: '/on' } });
  const p = { items: { type: 'number' }, allOf: [when(['object', 'number']), when(['array', 'number'])] };
  const root = openFieldForm({ type: 'object', properties: { own: p, rows: { type: 'array', items: p }, pair: { type: 'array', prefixItems: [p] } } }, { on: true, p: { own: 4, rows: [4], pair: [4] } });
  const shown = ['own', 'rows/0', 'pair/0'].map((path) => {
    const { type, jsonSchema } = root.find('/p/' + path)!;
    return [type, (jsonSchema as { type: unknown }).type];
  });
  expect(shown).toEqual([shown[0], shown[0], shown[0]]);
});

it('gives a number another node than a switch had, also where a piece that is off names a list', () => {
  const when = (name: string, piece: object) => ({ ...piece, controls: { active: `../${name} === true` } });
  const root = openFieldForm(
    { allOf: [when('on', { type: 'number' }), when('hold', { type: 'boolean' }), { type: ['string', 'array'], controls: { active: '../on === 1' } }] },
    { on: false, hold: true, p: true },
  );
  const former = root.find('/p')!;
  expect(former.type).toBe('boolean');
  root.setValue({ on: true, hold: false, p: 4 } as never);
  expect([root.find('/p')!.type, isFieldNodeDetached(former as never)]).toEqual(['number', true]);
});

it('spells an integer that a condition states beside a literal as it is written', () => {
  const root = openFieldForm({ enum: [null], allOf: [{ type: 'integer', controls: { active: '../on' } }, { type: 'number', controls: { active: '../hold' } }] }, { on: true, hold: false, p: 4 });
  const { type, schemaType, jsonSchema } = root.find('/p')!;
  expect([type, schemaType, (jsonSchema as { type: unknown }).type]).toEqual(['number', 'integer', 'integer']);
});

it('shows in a list what a row without a value has where the value chooses the node', () => {
  const root = openFieldForm({ type: 'array', items: { oneOf: [{ type: 'object' }, { type: 'number' }] } }, { p: [undefined] });
  const { items } = root.find('/p')!.jsonSchema as { items: { type: unknown } };
  expect(items.type).toEqual((root.find('/p/0')!.jsonSchema as { type: unknown }).type);
});

it('shows a list where two conditions leave a list and null of a field with names, whatever it holds', () => {
  const when = (type: string[]) => ({ type, controls: { active: '../on' } });
  for (const value of [null, [4], undefined]) {
    const root = openFieldForm({ properties: { x: { type: 'number' } }, allOf: [when(['string', 'null', 'array']), when(['null', 'array'])] }, { on: true, p: value });
    expect([value, root.find('/p')!.type, root.find('/p')!.value]).toEqual([value, 'array', value]);
  }
});
