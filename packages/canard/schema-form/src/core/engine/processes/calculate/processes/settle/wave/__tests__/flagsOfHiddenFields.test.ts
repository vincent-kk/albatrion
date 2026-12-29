import { describe, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import type { FieldNode } from '@/schema-form/core/surface';

import {
  type HiddenForm,
  control,
  hidden,
  list,
  listHiddenForms,
  number,
  object,
  throwWithout,
} from './fixtures/listHiddenForms';

/** A field that is not there has nothing to present, so its rules of presentation neither run nor fail. */
const NAMES = ['visible', 'readOnly', 'disabled'];
const FAILURE = /State key expression failed|Multiple/;

const open = (
  properties: object,
  defaultValue: object,
  more: { allOf?: object[]; $defs?: object; check?: unknown } = {},
) => {
  const { check, ...rest } = more;
  return nodeFromJSONSchema({
    jsonSchema: object(
      { on: number, k: number, h: number, ...properties },
      rest,
    ) as AuthoredSchema,
    defaultValue: defaultValue as never,
    context: { check },
  }) as FieldNode;
};
const write = (root: FieldNode, name: string, value: unknown) =>
  (root.find('/' + name) as FieldNode).setValue(value as never);
/** Read the three flags of a field that shows. */
const readFlags = (root: FieldNode, path: string) => {
  const { isVisible, isReadOnly, isDisabled } = root.find(path) as FieldNode;
  return { isVisible, isReadOnly, isDisabled };
};

describe.each(NAMES)('%s of a hidden field does not run', (name) => {
  const rule = { [name]: throwWithout('../h') };
  const forms: Record<string, HiddenForm> = {
    ...listHiddenForms(name),
    'a field hidden by its own condition': [hidden(control(rule, number)), 2],
    'a hidden object itself': [
      hidden(control(rule, object({ z: number }))),
      {},
    ],
    'a hidden list itself': [hidden(control(rule, list(number))), [1]],
  };
  it.each(Object.entries(forms))('%s', (_name, [rows, value, $defs]) => {
    const root = open({ rows }, { on: 0, rows: value }, { $defs });
    write(root, 'k', 3);
    expect(root.value).toEqual({ on: 0, k: 3 });
    expect(() => write(root, 'on', 1)).toThrow(FAILURE);
    // What failed is tried again with the next input while the field shows, and rests while it is hidden.
    expect(() => write(root, 'k', 4)).toThrow(FAILURE);
    write(root, 'on', 0);
    write(root, 'k', 5);
  });

  it('in a piece that is off', () => {
    const piece = control(
      { active: './on === 1' },
      { properties: { x: control(rule, number) } },
    );
    const root = open({ x: number }, { on: 0, x: 2 }, { allOf: [piece] });
    write(root, 'k', 3);
    expect(readFlags(root, '/x')).toEqual({
      isVisible: true,
      isReadOnly: false,
      isDisabled: false,
    });
    expect(() => write(root, 'on', 1)).toThrow(FAILURE);
  });
});

it.each([
  [
    'a field',
    { x: hidden(control({ readOnly: '@.check(/h)' }, number)) },
    '/x',
  ],
  [
    'a row',
    { x: hidden(list(control({ readOnly: '@.check(/h)' }, number))) },
    '/x/0',
  ],
])(
  'runs once each time %s shows, with the values of then',
  (_name, properties, path) => {
    const check = vi.fn((h: unknown) => h === 1);
    const x = path === '/x' ? 2 : [2];
    const root = open(properties, { on: 0, h: 1, x }, { check });
    write(root, 'h', 5);
    expect(check).not.toHaveBeenCalled();
    write(root, 'on', 1);
    expect(check.mock.calls).toEqual([[5]]);
    expect(readFlags(root, path).isReadOnly).toBe(false);
    write(root, 'on', 0);
    write(root, 'h', 1);
    expect(check).toHaveBeenCalledTimes(1);
    write(root, 'on', 1);
    expect(check.mock.calls).toEqual([[5], [1]]);
    expect(readFlags(root, path).isReadOnly).toBe(true);
    // The same value again: the field has a new lifetime, and the rule was asked nothing meanwhile.
    write(root, 'on', 0);
    write(root, 'on', 1);
    expect(check.mock.calls).toEqual([[5], [1], [1]]);
    write(root, 'k', 1);
    expect(check).toHaveBeenCalledTimes(3);
  },
);

/** What the rule reads has no value while the form loads, so only the field itself makes the rule run. */
it.each([
  ['a piece that always applies', {}],
  ['a condition that is off', { controls: { active: '/k === 1' } }],
])(
  'runs from the load on where a selection chooses the declarations, by %s',
  (_name, more) => {
    const x = control({ readOnly: '/h !== 5' }, number);
    const D = {
      allOf: [{ properties: { x } }, { properties: { x }, ...more }],
    };
    const root = open(
      { box: D, rows: list(D) },
      { box: { x: 1 }, rows: [{ x: 2 }] },
    );
    for (const path of ['/box/x', '/rows/0/x'])
      expect(readFlags(root, path).isReadOnly, path).toBe(true);
    write(root, 'h', 5);
    for (const path of ['/box/x', '/rows/0/x'])
      expect(readFlags(root, path).isReadOnly, path).toBe(false);
  },
);
