import { expect, it } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';
import { mountFieldNode, reloadFieldNodeForm } from '@/schema-form/core/surface';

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
