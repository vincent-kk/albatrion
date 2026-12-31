import { assert, expect, it } from 'vitest';

import type { BlueprintSchema } from '@/schema-form/core/engine/structures/blueprint';

import { dispatchSetValue } from '@/schema-form/core/engine/processes/dispatch';

import { routeValidationIssues } from '../utils/route/routeValidationIssues';
import { createRoutingTree } from './fixtures/createRoutingTree';

const names = { properties: { x: { type: 'string' } } };
const rows = { items: { type: 'string' } };
/** Make a declaration apply only while the switch is on. */
const when = (declaration: object) => ({
  ...declaration,
  controls: { active: '/on === true' },
});
const both = { type: ['object', 'array'] };
const mixed = { type: ['array', 'string'] };

/** A field, its value with the switch on, and the child that goes with the switch. */
const FIELDS: [name: string, field: object, value: unknown, child: string][] = [
  ['rows behind names', { allOf: [names, when(rows)] }, ['a'], '0'],
  ['rows before names', { allOf: [when(rows), names] }, ['a'], '0'],
  ['names behind rows', { allOf: [rows, when(names)] }, { x: 'a' }, 'x'],
  ['rows of one node', { ...both, allOf: [names, when(rows)] }, ['a'], '0'],
  ['names of one node', { ...both, allOf: [rows, when(names)] }, { x: 'a' }, 'x'],
  ['rows beside a text', { ...mixed, allOf: [when(rows)] }, ['a'], '0'],
];

/** Load a form whose field stands at an address, and turn the switch off. */
const openTurned = (field: object, value: unknown, isRow: boolean) => {
  const root = createRoutingTree({
    jsonSchema: {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        k: isRow ? { type: 'array', items: field } : field,
      },
    } as BlueprintSchema,
    defaultValue: { on: true, k: isRow ? [value] : value },
  });
  const on = root.__childrenByName__?.on;
  assert.isDefined(on);
  dispatchSetValue(on, false);
  const k = root.__childrenByName__?.k;
  const node = isRow ? k?.__childrenByName__?.[0] : k;
  assert.isDefined(node);
  return { root, node };
};

it.each(FIELDS.flatMap((field) => [[...field, false] as const, [...field, true] as const]))(
  'gives the error of a hidden child to no node: %s, %j with %j at %s, in a row: %s',
  (_name, field, value, child, isRow) => {
    const { root, node } = openTurned(field, value, isRow);
    expect(node.__childrenByName__?.[child]).toBeUndefined();
    const hidden = { dataPath: `${node.path}/${child}`, message: 'hidden' };
    const undeclared = { dataPath: `${node.path}/other`, message: 'other' };
    routeValidationIssues([root], [hidden, undeclared]);
    expect(node.unboundErrors).toEqual([undeclared]);
    expect(root.runtime.globalErrors).toEqual([hidden, undeclared]);
  },
);
