import { expect, it } from 'vitest';

import { isFieldNodeDetached } from '../../../../../../surface';
import { openFieldForm } from './fixtures/openFieldForm';

/** A field keeps its node while its node type stays the same (`reflect/DETAIL.md`), because a screen mounts the input of another node anew. */

const when = (name: string, type: string | readonly string[]) => ({ type, controls: { active: `../${name} === true` } });
const NUMBER = { type: 'number' };

it.each([
  ['an object and a number of three types', { type: ['object', 'number', 'string'], allOf: [when('on', ['object', 'number'])] }, 4, 4],
  ['a list and a text of three types', { type: ['array', 'number', 'string'], allOf: [when('on', ['array', 'string'])] }, 's', 's'],
  ['an object and a number beside names', { type: ['object', 'number', 'string'], properties: { x: NUMBER }, allOf: [when('on', ['object', 'number'])] }, 4, 4],
  ['an object, a list and a number of four types', { type: ['object', 'array', 'number', 'string'], allOf: [when('on', ['object', 'array', 'number'])] }, 4, 4],
  ['a number of a list and a number after one of a number and a text', { allOf: [when('off', ['array', 'number']), when('on', ['number', 'string'])] }, 4, 4],
  ['a number and a text in a list, without a literal and a text', { items: NUMBER, allOf: [{ enum: ['s'], controls: { active: '../off === true' } }, { type: ['number', 'string'], controls: { active: '../on !== 1' } }, when('off', 'string')] }, 's', 's'],
  ['null beside a number that another condition gives', { allOf: [when('off', 'number'), when('on', 'null')] }, null, undefined],
  ['null beside a number and a text that another condition gives', { allOf: [when('on', 'null'), when('off', ['number', 'string'])] }, null, undefined],
])('keeps the node of a field while a condition leaves %s', (_, field, value, former) => {
  const root = openFieldForm(field, { on: false, off: true, p: value });
  const node = root.find('/p')!;
  const look = () => [root.find('/p')!.type, root.find('/p')!.strategy];
  const before = look();
  expect(node.value).toEqual(former);
  root.setValue({ on: true, off: false, p: value } as never);
  expect([look(), root.find('/p') === node, isFieldNodeDetached(node as never), node.value]).toEqual([before, true, false, value]);
  root.setValue({ on: false, off: true, p: value } as never);
  expect([look(), root.find('/p') === node, isFieldNodeDetached(node as never), node.value]).toEqual([before, true, false, former]);
});

it.each([[{}], [{ properties: { x: NUMBER } }], [{ items: NUMBER }]])('shows a text alone beside %j, while a piece that is off gives a switch or a text', (children) => {
  const root = openFieldForm({ ...children, allOf: [when('off', ['boolean', 'string']), when('on', 'string')] }, { on: true, off: false, p: 's' });
  const look = () => [root.find('/p')!.type, root.find('/p')!.schemaType, root.find('/p')!.value];
  expect(look()).toEqual(['string', 'string', 's']);
  root.setValue({ on: false, off: true, p: 's' } as never);
  expect(look()).toEqual(['union', ['boolean', 'string'], 's']);
});

it('leaves null to the place without children of a type that applies, not to a list', () => {
  const field = { items: NUMBER, allOf: [when('on', ['number', 'null']), { anyOf: [{ type: 'null' }], controls: { active: '../on === true' } }] };
  const root = openFieldForm(field, { on: true, off: false, p: null });
  expect([root.find('/p')!.type, root.find('/p')!.value]).toEqual(['number', null]);
});

it('goes on while a condition changes the type of its node, and takes what its former type wrote', () => {
  const field = { allOf: [when('off', 'number'), when('on', ['object', 'number'])] };
  const root = openFieldForm(field, { on: false, off: true, p: 4 });
  const node = root.find('/p')!;
  expect(node.type).toBe('number');
  root.setValue({ on: true, off: false, p: 4 } as never);
  expect([root.find('/p') === node, node.type, node.value]).toEqual([true, 'union', 4]);
  node.setValue(9 as never);
  expect(root.find('/p')!.value).toBe(9);
});
