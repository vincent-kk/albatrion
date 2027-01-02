import { createRef } from 'react';

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import {
  type FieldInputProps,
  FieldNodeEventType,
  Form,
  type FormHandle,
  type JSONSchema,
  ValidationMode,
} from '../../index';

afterEach(cleanup);

/** A branch that reads as an empty list once it is given one. */
const listSchema = { type: 'array', items: { type: 'string' } } as const;

/** A branch that reads as an empty object once it is given one. */
const objectSchema = {
  type: 'object',
  properties: { item: { type: 'string' } },
} as const;

/**
 * Mount one probe at the given field and check each delivered pair against the node.
 * @param schema - Schema of the form hosting the probe
 * @param defaultValue - Initial source of the form
 * @param path - Probe's field path, empty at the root
 * @param controlled - Whether the probe opts into retaining its element across reading changes
 * @returns The field, its input, and an assertion for the last delivered props
 */
function mountProbe(
  schema: JSONSchema,
  defaultValue: unknown,
  path: string,
  controlled = false,
) {
  const ref = createRef<FormHandle>();
  const report = vi.fn();
  const Input = ({ value, misfit }: FieldInputProps) => {
    report(value, misfit);
    return <input aria-label="Reading" aria-invalid={misfit} />;
  };
  const view = render(
    <Form
      ref={ref}
      jsonSchema={schema}
      defaultValue={defaultValue}
      fieldInputMap={controlled ? undefined : { [path]: Input }}
      fieldInputDefinitions={
        controlled
          ? [
              {
                Component: Input,
                controlled: true,
                test: (node) => node.path === path,
              },
            ]
          : undefined
      }
      validationMode={ValidationMode.None}
      onError={() => {}}
    />,
  );
  const node = ref.current!.findNode(path)!;
  const input = view.getByRole('textbox', {
    name: 'Reading',
  });
  if (!(input instanceof HTMLInputElement))
    throw new Error('Missing probe input');
  input.focus();
  fireEvent.change(input, { target: { value: 'local text' } });
  const expectDelivery = () => {
    expect(view.getByRole('textbox', { name: 'Reading' })).toBe(input);
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe('local text');
    expect(report).toHaveBeenLastCalledWith(node.value, node.isMisfit);
  };
  expectDelivery();
  return { node, root: ref.current!.node!, expectDelivery };
}

it.each([
  [
    'nested branch array',
    { type: 'object', properties: { field: listSchema } },
    '/field',
    {},
    undefined,
    'ab',
  ],
  [
    'nested branch object',
    { type: 'object', properties: { field: objectSchema } },
    '/field',
    {},
    undefined,
    'ab',
  ],
  ['absent number', { type: 'number' }, '', undefined, undefined, 'x'],
] as const)(
  'delivers a misfit to a mounted %s whose reading stays the same',
  (_name, schema, path, initial, reading, rejected) => {
    const { node, expectDelivery } = mountProbe(schema, initial, path);
    const previous = node.value;
    expect(previous).toEqual(reading);
    expect(node.isMisfit).toBe(false);

    act(() => node.setValue(rejected));
    expect(node.value).toBe(previous);
    expect(node.isMisfit).toBe(true);
    expectDelivery();
  },
);

it('gives a nested branch its empty list when a write replaces the rejected source', () => {
  const { root, node, expectDelivery } = mountProbe(
    {
      type: 'object',
      properties: { field: listSchema, other: { type: 'number' } },
    },
    { field: 'ab', other: 1 },
    '/field',
    true,
  );
  expect(node.value).toBeUndefined();
  expect(node.isMisfit).toBe(true);

  act(() => root.setValue({ field: [], other: 2 }));
  expect(node.source).toEqual([]);
  expect(node.value).toEqual([]);
  expect(node.isMisfit).toBe(false);
  expectDelivery();
});

it.each([
  ['branch array of the form itself', listSchema, [], 'ab'],
  ['branch object of the form itself', objectSchema, {}, 'ab'],
  [
    'terminal array',
    { type: 'array', options: { terminal: true } },
    ['x'],
    'ab',
  ],
  [
    'terminal object',
    { type: 'object', options: { terminal: true } },
    {},
    'ab',
  ],
  ['string', { type: 'string' }, '', {}],
  ['nonempty string', { type: 'string' }, 'x', {}],
  ['number', { type: 'number' }, 1, 'x'],
] as const)(
  'delivers rejection along with the changed reading of a %s',
  (_name, schema, initial, rejected) => {
    const { node, expectDelivery } = mountProbe(schema, initial, '', true);
    act(() => node.setValue(rejected));
    expect(node.value).toBeUndefined();
    expect(node.isMisfit).toBe(true);
    expectDelivery();
  },
);

it('delivers a valid number when it replaces a rejected number source', () => {
  const { node, expectDelivery } = mountProbe(
    { type: 'number' },
    'x',
    '',
    true,
  );
  expect(node.value).toBeUndefined();
  expect(node.isMisfit).toBe(true);

  act(() => node.setValue(3));
  expect(node.value).toBe(3);
  expect(node.isMisfit).toBe(false);
  expectDelivery();
});

/** The gate selects number-only reading while keeping the same field mounted. */
const gatedSchema = {
  type: 'object',
  properties: {
    narrow: { type: 'boolean' },
    field: {
      type: ['number', 'string'],
      allOf: [{ controls: { active: '#/narrow' }, type: 'number' }],
    },
  },
} satisfies JSONSchema;

it.each([
  ['x', 'x', false],
  [{ wrong: true }, undefined, true],
] as const)(
  'delivers the endpoint props when a gate widens and narrows around source %j',
  (source, wideReading, isWideMisfit) => {
    const { root, node, expectDelivery } = mountProbe(
      gatedSchema,
      { narrow: true, field: source },
      '/field',
      true,
    );
    const gate = root.find('/narrow')!;
    expect(node.jsonSchema).toMatchObject({ type: ['number'] });
    expect(node.value).toBeUndefined();
    expect(node.isMisfit).toBe(true);

    act(() => gate.setValue(false));
    expect(node.jsonSchema).toMatchObject({ type: ['number', 'string'] });
    expect(node.source).toEqual(source);
    expect(node.value).toBe(wideReading);
    expect(node.isMisfit).toBe(isWideMisfit);
    expectDelivery();

    act(() => gate.setValue(true));
    expect(node.jsonSchema).toMatchObject({ type: ['number'] });
    expect(node.source).toEqual(source);
    expect(node.value).toBeUndefined();
    expect(node.isMisfit).toBe(true);
    expectDelivery();
  },
);

it('delivers a gate-driven misfit change for an absent array item reading', () => {
  const { root, node, expectDelivery } = mountProbe(
    {
      type: 'object',
      properties: {
        narrow: { type: 'boolean' },
        list: {
          type: 'array',
          items: {
            type: ['number', 'object'],
            allOf: [{ controls: { active: '#/narrow' }, type: 'number' }],
          },
        },
      },
    },
    { narrow: false, list: [null] },
    '/list/0',
  );
  const gate = root.find('/narrow')!;
  const revision = () =>
    node.revision(FieldNodeEventType.UpdateControlledProperties);
  const before = revision();
  expect([node.source, node.value, node.isMisfit]).toEqual([
    null,
    undefined,
    true,
  ]);

  act(() => gate.setValue(true));
  expect(root.find('/list/0')).toBe(node);
  expect(node.jsonSchema).toMatchObject({ type: ['number'] });
  expect([node.source, node.value, node.isMisfit]).toEqual([
    null,
    undefined,
    false,
  ]);
  expect(revision()).toBe(before + 1);
  expectDelivery();

  act(() => gate.setValue(false));
  expect([node.source, node.value, node.isMisfit]).toEqual([
    null,
    undefined,
    true,
  ]);
  expect(revision()).toBe(before + 2);
  expectDelivery();
});
