import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { ArrayNode, UnionNode } from '@/schema-form/core/surface';
import { FormErrorCode, FormWarningCode } from '@/schema-form/errors';

import { step } from '../../../../../__tests__/step-reference/step';
import type { ArrayVerb } from '../../../../../__tests__/step-reference/types';
import { FieldNodeEventType } from '../../../../../structures/record';

it('publishes live union children and retires their handles on a scalar switch', () => {
  const schema = {
    type: 'object',
    properties: {
      sibling: { type: 'number' },
      field: {
        type: ['object', 'string'],
        properties: { a: { type: 'string' } },
      },
    },
  } as const;
  const value = { sibling: 1, field: { a: 'loaded' } };
  const delivery: string[] = [];
  const root = nodeFromJSONSchema({
    jsonSchema: schema,
    defaultValue: value,
    onChange: () => delivery.push('change'),
  });
  const field = root.find('/field')!;
  const held = field.find('./a')!;
  const children = field.children;
  let reference = step(schema, undefined, { kind: 'load', value });
  const instance = reference.readings.get('/field/a')!.instance;
  expect(root.outputValue).toEqual(reference.readings.get('')?.output);
  expect(field.type).toBe('union');
  expect(field.strategy).toBe('branch');
  expect(children?.map(({ path }) => path)).toEqual(['/field/a']);
  expect(held.path).toBe('/field/a');

  root.find('/sibling')!.setValue(2);
  reference = step(schema, reference.state, { path: '/sibling', value: 2 });
  expect(field.children).toBe(children);
  delivery.length = 0;
  const onChildren = vi.fn();
  field.subscribe(({ type }) => {
    if (type & FieldNodeEventType.UpdateChildren) {
      delivery.push('children');
      onChildren(field.children?.map(({ path }) => path));
    }
  });
  field.setValue('scalar');
  reference = step(schema, reference.state, {
    path: '/field',
    value: 'scalar',
  });
  expect(root.outputValue).toEqual(reference.readings.get('')?.output);
  expect(root.find('/field')).toBe(field);
  expect(field.children).toEqual([]);
  expect(onChildren).toHaveBeenNthCalledWith(1, []);
  expect(delivery).toEqual(['children', 'change']);
  expect(field.find('./a')).toBeNull();

  const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  try {
    held.setValue('detached');
    reference = step(schema, reference.state, {
      kind: 'setHeld',
      instance,
      value: 'detached',
    });
    expect(root.outputValue).toEqual(reference.readings.get('')?.output);
    expect(reference.warnings).toEqual(['detached-write']);
    expect(warning).toHaveBeenCalledExactlyOnceWith(
      FormWarningCode.DetachedNodeWrite,
      expect.any(String),
      { path: '/field/a' },
    );
  } finally {
    warning.mockRestore();
  }

  field.setValue({ a: 'new' });
  reference = step(schema, reference.state, {
    path: '/field',
    value: { a: 'new' },
  });
  expect(root.outputValue).toEqual(reference.readings.get('')?.output);
  expect(onChildren).toHaveBeenNthCalledWith(2, ['/field/a']);
  expect(onChildren).toHaveBeenCalledTimes(2);
  expect(field.find('./a')).not.toBe(held);
});

it('publishes only the selected container and clears the live children it replaces', () => {
  const schema = {
    type: ['object', 'array'],
    properties: { a: { type: 'string' } },
    items: { type: 'number' },
  } as const;
  const value = { a: 'kept' };
  const root = nodeFromJSONSchema({ jsonSchema: schema, defaultValue: value });
  let reference = step(schema, undefined, { kind: 'load', value });
  root.setValue([1]);
  reference = step(schema, reference.state, { path: '', value: [1] });
  expect(root.outputValue).toEqual(reference.readings.get('')?.output);
  expect(root.children?.map(({ path }) => path)).toEqual(['/0']);
  expect(reference.readings.get('/a')?.keptSource).toBeUndefined();
  expect(root.inactiveValues).toEqual([]);
  expect(root.find('/a')).toBeNull();
  root.setValue({});
  reference = step(schema, reference.state, { path: '', value: {} });
  expect(root.outputValue).toEqual(reference.readings.get('')?.output);
  expect(root.children?.map(({ path }) => path)).toEqual(['/a']);
  expect(root.find('/a')?.value).toBeUndefined();
  expect(root.find('/0')).toBeNull();
  expect(reference.readings.get('/0')?.keptSource).toBeUndefined();
  expect(root.inactiveValues).toEqual([]);
});

it.each([
  [
    'array and string',
    { type: ['array', 'string'], items: { type: 'string' } },
  ],
  [
    'object and array',
    {
      type: ['object', 'array'],
      properties: { a: { type: 'string' } },
      items: { type: 'string' },
    },
  ],
] as const)(
  'applies array operations to the active array of a union of %s',
  (_name, union) => {
    const schema = { type: 'object', properties: { u: union } } as const;
    const value = { u: ['first', 'second'] };
    const root = nodeFromJSONSchema({
      jsonSchema: schema,
      defaultValue: value,
    });
    const host = root.find('/u');
    if (host?.type !== 'union' || host.strategy !== 'branch')
      throw Error('Expected a branch union');
    const second = host.find('/u/1');
    let reference = step(schema, undefined, { kind: 'load', value });
    expect(root.outputValue).toEqual(reference.readings.get('')?.output);

    const operations = [
      [
        { kind: 'push', path: '/u', value: 'third' },
        () => host.push('third'),
        3,
      ],
      [{ kind: 'remove', path: '/u', index: 0 }, () => host.remove(0), 'first'],
      [
        { kind: 'updateItem', path: '/u', index: 0, value: 'edited' },
        () => host.update(0, 'edited'),
        'edited',
      ],
      [{ kind: 'clear', path: '/u' }, () => host.clear(), undefined],
    ] as const;
    for (const [input, apply, result] of operations) {
      expect(apply()).toEqual(result);
      reference = step(schema, reference.state, input);
      expect(root.outputValue).toEqual(reference.readings.get('')?.output);
      expect(host.children?.map(({ path }) => path)).toEqual(
        [...reference.readings]
          .filter(([path, reading]) => path.startsWith('/u/') && reading.isLive)
          .map(([path]) => path),
      );
      if (input.kind === 'remove') expect(host.find('/u/0')).toBe(second);
    }
  },
);

it.each(['scalar', null, undefined, { a: 'named' }] as const)(
  'applies ordinary array verbs to a union holding %j',
  (value) => {
    const items = { type: 'string' } as const;
    const schema = {
      type: ['object', 'array', 'string', 'null'],
      properties: { a: { type: 'string' } },
      items,
    } as const;
    const initial = step(schema, undefined, { kind: 'load', value });
    const actions = [
      [{ kind: 'push', path: '', value: 'new' }, (node) => node.push('new')],
      [
        { kind: 'insert', path: '', index: 0, value: 'new' },
        (node) => node.insert(0, 'new'),
      ],
      [{ kind: 'remove', path: '', index: 0 }, (node) => node.remove(0)],
      [
        { kind: 'updateItem', path: '', index: 0, value: 'new' },
        (node) => node.update(0, 'new'),
      ],
      [{ kind: 'clear', path: '' }, (node) => node.clear()],
      [{ kind: 'pop', path: '' }, (node) => node.pop()],
    ] satisfies readonly (readonly [
      ArrayVerb,
      (node: ArrayNode | Extract<UnionNode, { strategy: 'branch' }>) => unknown,
    ])[];

    for (const [edit, apply] of actions) {
      const union = nodeFromJSONSchema({
        jsonSchema: schema,
        defaultValue: value,
      });
      if (union.strategy !== 'branch') throw Error('Expected a branch union');
      const array = nodeFromJSONSchema({
        jsonSchema: { type: 'array', items },
      });
      array.setValue(value);
      const arrayBefore = array.outputValue;
      expect(union.outputValue, edit.kind).toEqual(
        initial.readings.get('')?.output,
      );
      const reference = step(schema, initial.state, edit);
      expect(apply(union), edit.kind).toEqual(apply(array));
      if (edit.kind === 'clear') {
        expect(array.outputValue).toEqual(arrayBefore);
        expect(reference.state).toEqual(initial.state);
      }
      expect(union.outputValue, edit.kind).toEqual(
        reference.readings.get('')?.output,
      );
      expect(union.children.map(({ path }) => path).sort(), edit.kind).toEqual(
        [...reference.readings]
          .filter(([path, reading]) => path !== '' && reading.isLive)
          .map(([path]) => path)
          .sort(),
      );
    }
  },
);

it('admits a tuple union from its fixed positions while it holds a scalar', () => {
  const schema = {
    type: ['array', 'string'],
    prefixItems: [{ type: 'string' }],
  } as const;
  const value = 'scalar';
  const node = nodeFromJSONSchema({ jsonSchema: schema, defaultValue: value });
  if (node.strategy !== 'branch') throw Error('Expected a branch union');
  const initial = step(schema, undefined, { kind: 'load', value });

  expect(node.push('new')).toBe(1);
  const expected = step(schema, initial.state, {
    kind: 'push',
    path: '',
    value: 'new',
  });
  expect(node.outputValue).toEqual(expected.readings.get('')?.output);
  expect(node.find('/0')?.value).toEqual(expected.readings.get('/0')?.value);
});

it('refuses array verbs on a branch union without an array declaration', () => {
  const node = nodeFromJSONSchema({
    jsonSchema: {
      type: ['object', 'string'],
      properties: { a: { type: 'string' } },
    } as const,
    defaultValue: { a: 'named' },
  });
  const push: unknown = Reflect.get(node, 'push');
  if (typeof push !== 'function')
    throw Error('Expected the runtime array method');

  expect(() => Reflect.apply(push, node, ['new'])).toThrow(
    expect.objectContaining({ code: FormErrorCode.ArrayMethodOnNonArray }),
  );
  expect(node.outputValue).toEqual({ a: 'named' });
});

it('publishes a required property for the object shape and a misfit for another kind', () => {
  const schema = {
    type: ['object', 'string'],
    properties: { a: { type: 'string' }, b: { type: 'string' } },
    required: ['a'],
  } as const;
  const value = { a: 'value' };
  const root = nodeFromJSONSchema({ jsonSchema: schema, defaultValue: value });
  const reference = step(schema, undefined, { kind: 'load', value });
  expect(root.outputValue).toEqual(reference.readings.get('')?.output);
  expect(root.find('/a')?.isRequired).toBe(true);
  expect(root.find('/b')?.isRequired).toBe(false);
  expect(root.isMisfit).toBe(false);
  root.setValue([1]);
  const misfit = step(schema, reference.state, { path: '', value: [1] });
  expect(root.outputValue).toEqual(misfit.readings.get('')?.output);
  expect(root.isMisfit).toBe(true);
  expect(root.children).toEqual([
    expect.objectContaining({ path: '/a' }),
    expect.objectContaining({ path: '/b' }),
  ]);
});

it.each([
  {
    name: 'object and array',
    schema: {
      type: ['object', 'array'],
      properties: { a: { type: 'string' } },
      items: { type: 'number' },
    },
    value: { a: 'loaded' },
    inputs: [[1, 2], {}, { a: 'changed' }],
  },
  {
    name: 'object and string',
    schema: {
      type: ['object', 'string'],
      properties: { a: { type: 'string' } },
    },
    value: 'loaded',
    inputs: [{}, 'alternate', { a: 'changed' }],
  },
  {
    name: 'array and string',
    schema: { type: ['array', 'string'], items: { type: 'number' } },
    value: 'loaded',
    inputs: [[], 'alternate', [7]],
  },
  {
    name: 'object, number and null',
    schema: {
      type: ['object', 'number', 'null'],
      properties: { a: { type: 'string' } },
    },
    value: null,
    inputs: [{}, 4, { a: 'changed' }],
  },
] as const)(
  'delivers only the final shape of a $name batch',
  ({ schema, value, inputs }) => {
    const writes = inputs.map((value) => ({ path: '', value }));
    const onChange = vi.fn();
    const batched = nodeFromJSONSchema({
      jsonSchema: schema,
      defaultValue: value,
      onChange,
    });
    const separate = nodeFromJSONSchema({
      jsonSchema: schema,
      defaultValue: value,
    });
    const load = step(schema, undefined, { kind: 'load', value });
    let reference = load;
    const snapshots = writes.map((write) => {
      reference = step(schema, reference.state, write);
      separate.setValue(write.value);
      expect(separate.outputValue).toEqual(reference.readings.get('')?.output);
      return {
        value: separate.outputValue,
        children: separate.children?.map(({ path }) => path),
        inactive: separate.inactiveValues,
      };
    });
    onChange.mockClear();
    batched.batch(() => {
      for (const [index, write] of writes.entries()) {
        batched.setValue(write.value);
        expect({
          value: batched.outputValue,
          children: batched.children?.map(({ path }) => path),
          inactive: batched.inactiveValues,
        }).toEqual(snapshots[index]);
        expect(onChange).not.toHaveBeenCalled();
      }
    });
    reference = step(schema, load.state, { kind: 'batch', writes });
    expect(onChange).toHaveBeenCalledExactlyOnceWith(
      reference.readings.get('')?.output,
    );
    batched.resetSubtree();
    separate.resetSubtree();
    reference = step(schema, reference.state, { kind: 'reset', path: '' });
    expect(batched.outputValue).toEqual(reference.readings.get('')?.output);
    expect(separate.outputValue).toEqual(batched.outputValue);
  },
);

it.each([
  { shown: 'an object', m: { a: 1 } },
  { shown: 'nothing', m: undefined },
])(
  'runs array verbs on a union of an object and a list that shows $shown',
  ({ m }) => {
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: {
          // An address of two containers opens beside a handler.
          go: { type: 'number', controls: { inject: () => undefined } },
          m: {
            type: ['object', 'array'],
            properties: { a: { type: 'number' } },
            items: { type: 'number' },
          },
        },
      } as const,
      defaultValue: { m },
    });
    const node = root.find('/m');
    if (node?.type !== 'union' || node.strategy !== 'branch')
      throw Error('Expected a branch union');
    const before = root.outputValue;
    expect(node.update(0, 5)).toBe(undefined);
    expect(node.remove(0)).toBe(undefined);
    expect(node.pop()).toBe(undefined);
    node.clear();
    expect(root.outputValue).toEqual(before);
    expect(node.push(5)).toBe(1);
    expect(node.insert(0, 4)).toBe(2);
    expect(root.outputValue).toEqual({ m: [4, 5] });
  },
);
