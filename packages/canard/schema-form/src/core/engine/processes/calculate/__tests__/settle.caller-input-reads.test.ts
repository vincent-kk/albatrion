import { expect, it, vi } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';
import {
  mountFieldNode,
  reloadFieldNodeForm,
} from '@/schema-form/core/surface';

import { step } from '../../../__tests__/step-reference/step';

it('copies the mounted data before inspecting it', () => {
  let reads = 0;
  const { root } = makeFieldNodeTree(
    { type: 'object', properties: { name: { type: 'string' } } },
    {
      snapshot: {
        get name() {
          return `read-${++reads}`;
        },
      },
    },
  );

  mountFieldNode(root);

  expect({ reads, output: root.outputValue }).toEqual({
    reads: 1,
    output: { name: 'read-1' },
  });
});

it.each(['reset', 'updater'] as const)(
  'reads a value returned by a getter once during a %s write',
  (entry) => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: { name: { type: 'string' } },
    });
    mountFieldNode(root);
    let reads = 0;
    const input = {
      get name() {
        return `read-${++reads}`;
      },
    };

    if (entry === 'reset') reloadFieldNodeForm(root, input);
    else root.setValue(() => input);

    expect(reads).toBe(1);
    expect(root.outputValue).toEqual({ name: 'read-1' });
  },
);

it('reads a getter in a handler result once before installing it', () => {
  let reads = 0;
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: {
      trigger: {
        type: 'boolean',
        controls: {
          injectTo: (value: unknown) =>
            value === true
              ? {
                  '../target': {
                    get name() {
                      return `read-${++reads}`;
                    },
                  },
                }
              : {},
        },
      },
      target: {
        type: 'object',
        properties: { name: { type: 'string' } },
      },
    },
  });
  mountFieldNode(root);

  root.find('/trigger')?.setValue(true);

  expect(reads).toBe(1);
  expect(root.outputValue).toEqual({
    trigger: true,
    target: { name: 'read-1' },
  });
});

it('reads only the declared hidden getter from a compound injectTo value', () => {
  const declared = vi.fn(() => 'kept');
  const unknown = vi.fn(() => 'ignored');
  const value = Object.defineProperties(
    {},
    {
      declared: { get: declared },
      unknown: { get: unknown },
    },
  );
  const schema = {
    type: 'object',
    properties: {
      source: {
        type: 'boolean',
        controls: {
          injectTo: (input: unknown) =>
            input === true ? { '../target': value } : undefined,
        },
      },
      target: {
        type: 'object',
        properties: { declared: { type: 'string' } },
      },
    },
  } as const;
  const initial = { source: true };
  const expected = { source: true, target: { declared: 'kept' } };
  const reference = step(schema, undefined, { kind: 'load', value: initial });
  expect(reference.readings.get('')?.output).toEqual(expected);
  expect(declared).toHaveBeenCalledExactlyOnceWith();
  expect(unknown).not.toHaveBeenCalled();
  declared.mockClear();

  const { root } = makeFieldNodeTree(schema);
  mountFieldNode(root, initial);

  expect(root.outputValue).toEqual(expected);
  expect(declared).toHaveBeenCalledExactlyOnceWith();
  expect(unknown).not.toHaveBeenCalled();
});

it('reads a key that two gated alternatives declare once', () => {
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: { mode: { type: 'string' } },
    allOf: [
      {
        controls: { active: './mode === "text"' },
        properties: { p: { type: 'string' } },
      },
      {
        controls: { active: './mode === "count"' },
        properties: { p: { type: 'number' } },
      },
    ],
  });
  let reads = 0;
  root.setValue({
    mode: 'count',
    get p() {
      reads += 1;
      return reads;
    },
  });
  expect(reads).toBe(1);
  expect(root.value).toEqual({ mode: 'count', p: 1 });
});

it('reads a non-enumerable key declared only by a later container alternative', () => {
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: { mode: { type: 'string' } },
    allOf: [
      {
        controls: { active: './mode === "a"' },
        properties: { p: { type: 'array', items: { type: 'string' } } },
      },
      {
        controls: { active: './mode === "b"' },
        properties: {
          p: { type: 'object', properties: { b: { type: 'string' } } },
        },
      },
    ],
  });
  mountFieldNode(root, { mode: 'b', p: { b: 'initial' } });
  let reads = 0;
  let unknownReads = 0;
  const p = Object.defineProperties(
    {},
    {
      b: {
        get() {
          reads += 1;
          return 'B';
        },
      },
      unknown: {
        get() {
          unknownReads += 1;
          return 'ignored';
        },
      },
    },
  );

  root.setValue({ mode: 'b', p });

  expect({ reads, unknownReads, output: root.outputValue }).toEqual({
    reads: 1,
    unknownReads: 0,
    output: { mode: 'b', p: { b: 'B' } },
  });
});

it.each(['value', 'updater'] as const)(
  'reads a declared own key of an inactive object alternative during a direct %s write',
  (entry) => {
    const schema = {
      type: 'object',
      properties: { mode: { type: 'string' } },
      allOf: [
        {
          controls: { active: './mode === "object"' },
          properties: {
            value: { type: 'object', properties: { '0': { type: 'string' } } },
          },
        },
        {
          controls: { active: './mode === "array"' },
          properties: { value: { type: 'array', items: { type: 'number' } } },
        },
      ],
    } as const;
    const { root } = makeFieldNodeTree(schema);
    const loaded = { mode: 'object', value: { '0': 'old' } };
    let reference = step(schema, undefined, { kind: 'load', value: loaded });
    mountFieldNode(root, loaded);
    expect.soft(root.outputValue).toEqual(reference.readings.get('')?.output);

    for (const edit of [
      { path: '/mode', value: 'array' },
      { path: '/value', value: [4] },
    ]) {
      root.find(edit.path)?.setValue(edit.value);
      reference = step(schema, reference.state, edit);
      expect.soft(root.outputValue).toEqual(reference.readings.get('')?.output);
    }

    const reads = { engine: 0, reference: 0 };
    /** Create separate owned inputs so a read is attributed to the correct engine. */
    const input = (reader: keyof typeof reads) =>
      Object.defineProperty({}, '0', {
        get() {
          reads[reader] += 1;
          return 'new';
        },
      });
    const field = root.find('/value');
    if (!field) throw Error('Expected the active array alternative');
    const value = input('engine');
    field.setValue(entry === 'updater' ? () => value : value);
    reference = step(schema, reference.state, {
      path: '/value',
      value: input('reference'),
    });
    expect.soft(root.outputValue).toEqual(reference.readings.get('')?.output);
    expect.soft(reads).toEqual({ engine: 1, reference: 1 });

    for (const value of ['object', 'array']) {
      root.find('/mode')?.setValue(value);
      reference = step(schema, reference.state, { path: '/mode', value });
      expect.soft(root.outputValue).toEqual(reference.readings.get('')?.output);
    }
  },
);

it('reads a non-enumerable key declared only by a later array item alternative', () => {
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: {
      mode: { type: 'string' },
      list: {
        type: 'array',
        allOf: [
          {
            controls: { active: '#/mode === "a"' },
            items: { type: 'array', items: { type: 'string' } },
          },
          {
            controls: { active: '#/mode === "b"' },
            items: { type: 'object', properties: { b: { type: 'string' } } },
          },
        ],
      },
    },
  });
  mountFieldNode(root, { mode: 'b', list: [{ b: 'initial' }] });
  let reads = 0;
  const item = Object.defineProperty({}, 'b', {
    get() {
      reads += 1;
      return 'B';
    },
  });

  root.setValue({ mode: 'b', list: [item] });

  expect({ reads, output: root.outputValue }).toEqual({
    reads: 1,
    output: { mode: 'b', list: [{ b: 'B' }] },
  });
});

it('restores the mounted data on a reset after the caller changed the object it mounted', () => {
  const mounted = { name: 'mounted', tags: ['a'] };
  const { root } = makeFieldNodeTree(
    {
      type: 'object',
      properties: {
        name: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
      },
    },
    { snapshot: mounted },
  );
  mountFieldNode(root);
  mounted.name = 'changed';
  mounted.tags[0] = 'changed';
  root.setValue({ name: 'edited', tags: ['edited'] });
  root.resetSubtree();
  expect(root.value).toEqual({ name: 'mounted', tags: ['a'] });
});

it('reads the getter of an array verb payload once', () => {
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: {
      list: {
        type: 'array',
        items: { type: 'object', properties: { a: { type: 'string' } } },
      },
    },
  });
  root.setValue({ list: [] });
  const list = root.find('/list');
  if (list?.type !== 'array') throw new Error('Expected an array node');
  let reads = 0;
  list.push({
    get a() {
      reads += 1;
      return 'pushed';
    },
  });
  expect(reads).toBe(1);
  expect(root.value).toEqual({ list: [{ a: 'pushed' }] });
});

it.each(['insert', 'update'] as const)(
  'reads the getter of an array %s payload once',
  (verb) => {
    const { root } = makeFieldNodeTree({
      type: 'array',
      items: { type: 'object', properties: { name: { type: 'string' } } },
    });
    mountFieldNode(root, verb === 'update' ? [{ name: 'old' }] : []);
    if (root.type !== 'array') throw new Error('Expected an array node');
    let reads = 0;

    root[verb](0, {
      get name() {
        return `read-${++reads}`;
      },
    });

    expect(reads).toBe(1);
    expect(root.outputValue).toEqual([{ name: 'read-1' }]);
  },
);

it.each(['push', 'insert', 'update'] as const)(
  'reads only the declared non-enumerable keys of an array %s payload',
  (verb) => {
    const schema = {
      type: 'object',
      properties: {
        list: {
          type: 'array',
          items: { type: 'object', properties: { a: { type: 'string' } } },
        },
      },
    } as const;
    const loaded = { list: verb === 'update' ? [{ a: 'old' }] : [] };
    const reads = { declared: 0, unknown: 0 };
    const item = Object.defineProperties(
      {},
      {
        a: {
          get() {
            reads.declared += 1;
            return 'A';
          },
        },
        hidden: {
          get() {
            reads.unknown += 1;
            return 'H';
          },
        },
      },
    );
    let reference = step(schema, undefined, { kind: 'load', value: loaded });
    reference = step(
      schema,
      reference.state,
      verb === 'push'
        ? { kind: 'push', path: '/list', value: item }
        : verb === 'insert'
          ? { kind: 'insert', path: '/list', index: 0, value: item }
          : { kind: 'updateItem', path: '/list', index: 0, value: item },
    );
    reads.declared = 0;
    reads.unknown = 0;
    const { root } = makeFieldNodeTree(schema);
    mountFieldNode(root, loaded);
    const list = root.find('/list');
    if (list?.type !== 'array') throw new Error('Expected an array node');

    if (verb === 'push') list.push(item);
    else list[verb](0, item);

    expect({ reads, output: root.outputValue }).toEqual({
      reads: { declared: 1, unknown: 0 },
      output: reference.readings.get('')?.output,
    });
  },
);

it.each(['push', 'insert'] as const)(
  'copies the keys of a new position with multiple item declarations on %s',
  (verb) => {
    const schema = {
      type: 'object',
      properties: {
        mode: { type: 'string' },
        list: {
          type: 'array',
          allOf: [
            {
              controls: { active: '#/mode === "number"' },
              items: { type: 'number' },
            },
            {
              controls: { active: '#/mode === "object"' },
              items: {
                type: 'object',
                properties: { name: { type: 'string' } },
              },
            },
          ],
        },
      },
    } as const;
    const initial = { mode: 'object', list: [{ name: 'first' }] };
    const { root } = makeFieldNodeTree(schema);
    mountFieldNode(root, initial);
    const list = root.find('/list');
    if (list?.type !== 'array') throw Error('Expected an array node');
    const declared = vi.fn(() => 'inserted');
    const unknown = vi.fn(() => 'hidden');
    const value = Object.defineProperties(
      {},
      {
        name: { get: declared },
        unknown: { get: unknown },
      },
    );
    const loaded = step(schema, undefined, { kind: 'load', value: initial });
    expect(root.outputValue).toEqual(loaded.readings.get('')?.output);
    const written = step(
      schema,
      loaded.state,
      verb === 'push'
        ? { kind: 'push', path: '/list', value }
        : { kind: 'insert', path: '/list', index: 0, value },
    );
    expect(declared).toHaveBeenCalledTimes(1);
    expect(unknown).not.toHaveBeenCalled();
    declared.mockClear();

    if (verb === 'push') list.push(value);
    else list.insert(0, value);

    expect(declared).toHaveBeenCalledTimes(1);
    expect(unknown).not.toHaveBeenCalled();
    expect(root.outputValue).toEqual(written.readings.get('')?.output);
  },
);
