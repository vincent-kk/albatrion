import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { FormErrorCode, FormWarningCode } from '@/schema-form/errors';

import { step } from '../../../__tests__/step-reference/step';
import { FieldNodeEventType } from '../../../record';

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

it('publishes only the selected container and lists a retained named child', () => {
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
  expect(root.inactiveValues).toContainEqual({
    path: '/a',
    value: reference.readings.get('/a')?.keptSource,
  });
  expect(root.find('/a')).toBeNull();
  root.setValue({});
  reference = step(schema, reference.state, { path: '', value: {} });
  expect(root.outputValue).toEqual(reference.readings.get('')?.output);
  expect(root.find('/a')?.value).toBe('kept');
  expect(root.find('/0')).toBeNull();
  expect(root.inactiveValues).toContainEqual({
    path: '/0',
    value: reference.readings.get('/0')?.keptSource,
  });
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

it.each([
  {
    name: 'a string',
    schema: { type: ['array', 'string'], items: { type: 'string' } },
    value: 'scalar',
  },
  {
    name: 'an object',
    schema: {
      type: ['object', 'array'],
      properties: { a: { type: 'string' } },
      items: { type: 'string' },
    },
    value: { a: 'named' },
  },
] as const)(
  'refuses structural array edits while a branch union holds $name',
  ({ schema, value }) => {
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: { u: schema },
      },
      defaultValue: { u: value },
    });
    const host = root.find('/u');
    if (host?.type !== 'union' || host.strategy !== 'branch')
      throw Error('Expected a branch union');
    const verbs = {
      push: () => host.push('new'),
      remove: () => host.remove(0),
      update: () => host.update(0, 'new'),
      clear: () => host.clear(),
    };
    for (const [kind, apply] of Object.entries(verbs)) {
      expect(apply).toThrow(
        expect.objectContaining({
          code: FormErrorCode.ArrayMethodOnNonArray,
          message: `Cannot ${kind} non-array node at /u`,
        }),
      );
      expect(root.outputValue).toEqual({ u: value });
    }
  },
);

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
  expect(root.children).toEqual([]);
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
