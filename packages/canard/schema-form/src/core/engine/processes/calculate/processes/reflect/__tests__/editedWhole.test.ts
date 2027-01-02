import { expect, it } from 'vitest';

import { buildFieldNodeTree, mountFieldNode } from '../../../../../../surface';
import { openFieldForm } from './fixtures/openFieldForm';
import { readFieldLayout } from './fixtures/readFieldLayout';

/** The rule of `prepare/DETAIL.md`: a field of several kinds is edited whole while no declaration that applies gives it children. */

it.each([
  [['object', 'string'], { a: 1 }],
  [['object', 'string'], 'text'],
  [['object', 'string'], undefined],
  [['array', 'string'], [1]],
  [['object', 'array'], { a: 1 }],
  [['object', 'array'], [1]],
  [['array', 'string'], [], { items: false }],
])('edits a field of the types %j without children whole with the value %j', (type, p, keywords: object = {}) => {
  expect(readFieldLayout(openFieldForm({ type, ...keywords }, { p }))).toEqual(['union', 'terminal', null, p]);
});

it.each([
  ['object', 'object', { x: '1' }],
  [['object', 'null'], 'object', null],
  ['array', 'array', [1, 'a']],
  [['object', 'string'], 'union', { x: '1' }],
  [['object', 'string'], 'union', 'text'],
])('keeps one node without children for a field of the type %j that one input edits', (type, kind, p) => {
  const root = openFieldForm(
    {
      type,
      properties: { x: { type: 'number' } },
      items: { type: 'number' },
      options: { terminal: true },
    },
    { p },
  );
  const field = root.find('/p')!;
  expect(readFieldLayout(root)).toEqual([kind, 'terminal', null, p]);
  field.setValue(undefined as never);
  expect(readFieldLayout(root)).toEqual([kind, 'terminal', null, undefined]);
  expect(root.find('/p')).toBe(field);
});

it.each([
  ['names', { properties: { x: { type: 'number' } } }, { y: 1 }, ['x']],
  ['rows', { items: { type: 'number' } }, [], []],
])('divides it while a condition gives it %s', (_, piece, p, names) => {
  const root = openFieldForm(
    {
      type: ['object', 'array', 'string'],
      allOf: [{ controls: { active: '../on' }, ...piece }],
    },
    { on: false, p },
  );
  const field = root.find('/p');
  const whole = ['union', 'terminal', null, p];
  const divided = ['union', 'branch', names, p];
  expect(readFieldLayout(root)).toEqual(whole);
  root.find('/on')!.setValue(true as never);
  expect(readFieldLayout(root)).toEqual(divided);
  root.find('/on')!.setValue(false as never);
  expect(readFieldLayout(root)).toEqual(whole);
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
  const root = openFieldForm(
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

it('keeps an object of a sole kind divided, although it declares no children', () => {
  expect(readFieldLayout(openFieldForm({ type: ['object', 'null'] }, { p: { a: 1 } }))).toEqual(['object', 'branch', [], { a: 1 }]);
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
