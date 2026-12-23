import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { buildFieldNodeTree, mountFieldNode } from '@/schema-form/core/surface';
import { FormWarningCode } from '@/schema-form/errors';

import { step } from '../../../../../__tests__/step-reference/step';
import { FieldNodeEventType } from '../../../../../structures/record';

it('keeps a surviving container and requests refresh for its changed reading', () => {
  const root = buildFieldNodeTree({
    jsonSchema: {
      type: 'object',
      properties: {
        close: { type: 'boolean' },
        p: {
          type: 'object',
          properties: { x: { type: 'number' } },
          allOf: [
            { controls: { active: '/close' }, options: { terminal: true } },
          ],
        },
        sibling: { type: 'string' },
      },
    },
  });
  mountFieldNode(root, { close: false, p: { x: 1 }, sibling: 'unchanged' });
  const host = root.find('/p')!;
  const selector = root.find('/close')!;
  const sibling = root.find('/sibling')!;
  const refresh = FieldNodeEventType.RequestRefresh;
  const initial = host.revision(refresh);
  root.find('/p/x')!.setValue(2);
  const branchRevision = host.revision(refresh);
  expect(branchRevision).toBe(initial + 1);

  selector.setValue(true);
  expect(root.find('/p')).toBe(host);
  expect(host.strategy).toBe('terminal');
  expect(host.revision(refresh)).toBe(branchRevision);
  host.setValue({ x: 3 });
  expect(host.value).toEqual({ x: 3 });
  const beforeReopening = host.revision(refresh);

  selector.setValue(false);
  expect(root.find('/p')).toBe(host);
  expect(root.find('/sibling')).toBe(sibling);
  expect(host.strategy).toBe('branch');
  expect(host.revision(refresh)).toBe(beforeReopening);
  root.find('/p/x')!.setValue(4);
  expect(host.revision(refresh)).toBe(beforeReopening + 1);
});

it('keeps named, list and tuple records across compatible selections', () => {
  const union = { type: ['number', 'string', 'null'] } as const;
  const nonNullable = { type: ['number', 'string'] } as const;
  const narrowed = { type: 'number' } as const;
  const facet = { minimum: 1 } as const;
  const settings = { options: { omitEmpty: false } } as const;
  const schema = {
    type: 'object',
    properties: {
      narrow: { type: 'boolean' },
      excludeNull: { type: 'boolean' },
      applyFacet: { type: 'boolean' },
      applySettings: { type: 'boolean' },
      named: union,
      list: { type: 'array', items: union },
      tuple: { type: 'array', prefixItems: [union] },
    },
    allOf: [
      {
        controls: { active: './excludeNull' },
        properties: {
          named: nonNullable,
          list: { items: nonNullable },
          tuple: { prefixItems: [nonNullable] },
        },
      },
      {
        controls: { active: './narrow' },
        properties: {
          named: narrowed,
          list: { items: narrowed },
          tuple: { prefixItems: [narrowed] },
        },
      },
      {
        controls: { active: './applyFacet' },
        properties: {
          named: facet,
          list: { items: facet },
          tuple: { prefixItems: [facet] },
        },
      },
      {
        controls: { active: './applySettings' },
        properties: {
          named: settings,
          list: { items: settings },
          tuple: { prefixItems: [settings] },
        },
      },
    ],
  } as const;
  const value = {
    narrow: false,
    excludeNull: false,
    applyFacet: false,
    applySettings: false,
    named: 2,
    list: [2],
    tuple: [2],
  };
  const root = nodeFromJSONSchema({ jsonSchema: schema, defaultValue: value });
  let reference = step(schema, undefined, { kind: 'load', value });
  expect(root.outputValue).toEqual(reference.readings.get('')?.output);
  const heldFields = ['/named', '/list/0', '/tuple/0'].map((path) => ({
    path,
    node: root.find(path)!,
    instance: reference.readings.get(path)!.instance,
  }));

  for (const [path, enabled] of [
    ['/excludeNull', true],
    ['/narrow', true],
    ['/applyFacet', true],
    ['/applySettings', true],
    ['/narrow', false],
    ['/excludeNull', false],
    ['/applyFacet', false],
    ['/applySettings', false],
  ] as const) {
    root.find(path)!.setValue(enabled);
    reference = step(schema, reference.state, { path, value: enabled });
    expect(root.outputValue).toEqual(reference.readings.get('')?.output);
    for (const held of heldFields) {
      expect(reference.readings.get(held.path)?.instance, held.path).toBe(
        held.instance,
      );
      expect(root.find(held.path), held.path).toBe(held.node);
      expect(Reflect.get(held.node, 'isDetached'), held.path).toBe(false);
      expect(held.node.value, held.path).toEqual(
        reference.readings.get(held.path)?.value,
      );
    }
  }
});

it('keeps the number item record and its held write across nullability changes', () => {
  const schema = {
    type: 'object',
    properties: { on: { type: 'boolean' } },
    allOf: [
      {
        controls: { active: './on' },
        properties: { list: { type: 'array', items: { type: 'number' } } },
      },
      {
        controls: { active: '!./on' },
        properties: {
          list: {
            type: 'array',
            items: { type: ['number', 'null'] },
          },
        },
      },
    ],
  } as const;
  const value = { on: true, list: [2] };
  const root = nodeFromJSONSchema({ jsonSchema: schema, defaultValue: value });
  let reference = step(schema, undefined, { kind: 'load', value });
  const held = root.find('/list/0')!;
  const instance = reference.readings.get('/list/0')!.instance;
  expect(root.outputValue).toEqual(reference.readings.get('')?.output);

  root.find('/on')!.setValue(false);
  reference = step(schema, reference.state, { path: '/on', value: false });
  expect(root.outputValue).toEqual(reference.readings.get('')?.output);
  expect(reference.readings.get('/list/0')?.instance).toBe(instance);
  expect(root.find('/list/0') === held).toBe(true);
  expect(Reflect.get(held, 'isDetached')).toBe(false);
  expect(held.isNullable).toBe(true);
  expect(held.value).toBe(2);

  held.setValue(19);
  reference = step(schema, reference.state, {
    kind: 'setHeld',
    instance,
    value: 19,
  });
  expect(root.outputValue).toEqual(reference.readings.get('')?.output);
  expect(root.outputValue).toEqual({ on: false, list: [19] });

  root.find('/on')!.setValue(true);
  reference = step(schema, reference.state, { path: '/on', value: true });
  expect(root.outputValue).toEqual(reference.readings.get('')?.output);
  expect(root.outputValue).toEqual({ on: true, list: [19] });
  expect(reference.readings.get('/list/0')?.instance).toBe(instance);
  expect(root.find('/list/0') === held).toBe(true);
  expect(Reflect.get(held, 'isDetached')).toBe(false);
  expect(held.isNullable).toBe(false);
});

it.each([
  { from: 'number', items: { type: 'number' }, initial: 2 },
  {
    from: 'array',
    items: { type: 'array', items: { type: 'number' } },
    initial: [2],
  },
] as const)(
  'refuses held writes after replacing a $from item with a string item',
  ({ from, items, initial }) => {
    const schema = {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        list: {
          type: 'array',
          allOf: [
            { controls: { active: '../on' }, items },
            {
              controls: { active: '!../on' },
              items: { type: 'string', default: 'entered' },
            },
          ],
        },
      },
    } as const;
    const value = { on: true, list: [initial] };
    const report = vi.fn();
    const root = nodeFromJSONSchema({
      jsonSchema: schema,
      defaultValue: value,
      errorReporter: { hasConsumer: () => true, report },
    });
    let reference = step(schema, undefined, { kind: 'load', value });
    const held = root.find('/list/0')!;
    const instance = reference.readings.get('/list/0')!.instance;
    expect(root.outputValue).toEqual(reference.readings.get('')?.output);

    root.find('/on')!.setValue(false);
    reference = step(schema, reference.state, { path: '/on', value: false });
    const current = root.find('/list/0');
    // A leaf reads the source the other type left; the step reference starts the item with its default instead.
    const switched =
      from === 'number'
        ? { on: false, list: ['2'] }
        : reference.readings.get('')?.output;
    expect(root.outputValue).toEqual(switched);
    expect(root.find('/list')?.value).toEqual([current?.value]);
    expect(current).not.toBe(held);
    expect(Reflect.get(held, 'isDetached')).toBe(true);
    expect(reference.readings.get('/list/0')?.instance).not.toBe(instance);

    const actions = [
      {
        apply: () => held.setValue(19),
        operation: { kind: 'setHeld', instance, value: 19 },
      },
      {
        apply: () => held.resetSubtree(),
        operation: { kind: 'resetHeld', instance },
      },
      ...(held.type === 'array'
        ? [
            { apply: () => held.push(1) },
            { apply: () => held.insert(0, 1) },
            { apply: () => held.update(0, 1) },
            { apply: () => held.remove(0) },
            { apply: () => held.pop() },
            { apply: () => held.clear() },
          ]
        : []),
    ] as const;
    for (const action of actions) {
      report.mockClear();
      action.apply();
      if ('operation' in action) {
        reference = step(schema, reference.state, action.operation);
        expect(reference.warnings).toEqual(['detached-write']);
      }
      expect(root.outputValue).toEqual(switched);
      expect(root.find('/list/0')).toBe(current);
      expect(report).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          code: FormWarningCode.DetachedNodeWrite,
          path: '/list/0',
        }),
      );
    }
  },
);
