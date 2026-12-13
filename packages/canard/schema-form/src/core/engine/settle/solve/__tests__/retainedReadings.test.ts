import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { readFieldNodeRuntime } from '@/schema-form/__tests__/helpers/readFieldNodeRuntime';
import { isArrayNode } from '@/schema-form/core/surface';

import { readEngineCheckpoint } from '../../../__tests__/fixtures/readEngineCheckpoint';
import * as solver from '../solve';
import { makeSolveInput } from './makeSolveInput';

/** Render the fixture's acyclic values with functions identified by their authored names. */
function readValue(value: unknown): unknown {
  if (typeof value === 'function') return { functionName: value.name };
  if (Array.isArray(value)) return value.map(readValue);
  if (typeof value === 'object' && value !== null)
    return Reflect.ownKeys(value).map((key) => [
      key,
      readValue(Reflect.get(value, key)),
    ]);
  return value;
}

/** Read every instance getter, pairing its value with its identity on a repeated read. */
function readNode(node: object, rootPrototype: object | null) {
  const isNode = (value: unknown): value is object =>
    typeof value === 'object' &&
    value !== null &&
    Object.getPrototypeOf(value) === rootPrototype;
  return Object.entries(
    Object.getOwnPropertyDescriptors(Object.getPrototypeOf(node)),
  )
    .filter(([, descriptor]) => descriptor.get)
    .map(([key]) => {
      const value: unknown = Reflect.get(node, key);
      const repeated: unknown = Reflect.get(node, key);
      if (isNode(value))
        return [key, Reflect.get(value, 'path'), value === repeated];
      if (Array.isArray(value) && value.some(isNode))
        return [key, value.map((item) => item.path), value === repeated];
      if (key === 'runtime' || key === 'behavior' || key === 'blueprintNode')
        return [key, typeof value, value === repeated];
      return [key, readValue(value), Object.is(value, repeated)];
    });
}

it('preserves settled node reads and identities across early and deferred observation', () => {
  let calls: unknown[] = [];
  const injectTo = (value: unknown, context: unknown) => {
    calls.push([readValue(value), readValue(context)]);
    return {};
  };
  const run = (early: boolean) => {
    calls = [];
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: {
          show: { type: 'boolean' },
          keep: { type: 'string', default: 'kept' },
          list: { type: 'array', items: { type: 'number' } },
          child: {
            type: 'object',
            controls: { active: '../show', unsetOnInactive: false },
            properties: {
              nested: {
                type: 'string',
                controls: {
                  injectTo,
                  resetInteraction: true,
                },
              },
            },
          },
        },
      },
      defaultValue: { show: true, child: { nested: 'start' }, list: [2, 3] },
    });
    const { show, keep, list, child, nested, item } = {
      show: root.find('/show'),
      keep: root.find('/keep'),
      list: root.find('/list'),
      child: root.find('/child'),
      nested: root.find('/child/nested'),
      item: root.find('/list/1'),
    };
    const rootPrototype = Object.getPrototypeOf(root);
    if (
      !show ||
      !keep ||
      !isArrayNode(list) ||
      Object.getPrototypeOf(list) !== rootPrototype ||
      !child ||
      !nested ||
      !item
    )
      throw new Error(
        'Expected a mounted tree with both array items and the gated field',
      );
    const nodes = [root, show, keep, list, child, nested, item];
    const readGetters = (node: object) => readNode(node, rootPrototype);
    if (early) {
      nodes.forEach(readGetters);
      readEngineCheckpoint(root);
    }
    nested.setValue('next');
    show.setValue(false);
    if (early) {
      nodes.forEach(readGetters);
      readEngineCheckpoint(root);
    }
    const popped = list.pop();
    list.push(5);
    const checkpoint = readEngineCheckpoint(root);
    return {
      calls,
      popped,
      inactive: root.inactiveValues,
      final: nodes.map(readGetters),
      checkpoint,
      identities: [
        root.find('/keep') === keep,
        root.find('/list/1') === item,
        root.find('/child') === child,
        root.find('/child/nested') === nested,
        child.rootNode === root,
        readFieldNodeRuntime(nested) === readFieldNodeRuntime(root),
      ],
    };
  };
  const late = run(false);
  const early = run(true);
  expect(early.calls).toEqual(late.calls);
  expect(early.popped).toBe(late.popped);
  expect(early.inactive).toEqual(late.inactive);
  expect(early.checkpoint).toEqual(late.checkpoint);
  expect(early.identities).toEqual(late.identities);
  for (const [index, readings] of early.final.entries())
    for (const [key, value, identity] of readings)
      expect([value, identity], String(key)).toEqual(
        late.final[index].find(([name]) => name === key)?.slice(1),
      );
  expect(late.popped).toBe(3);
  expect(late.inactive).toContainEqual({
    path: '/child/nested',
    value: 'next',
  });
  expect(late.identities.slice(0, 2)).toEqual([true, false]);
});

it('keeps default and attachment contents and reference reuse after a later solve', () => {
  const handler = () => ({});
  const input = makeSolveInput(
    {
      type: 'object',
      properties: {
        proposed: { type: 'object', default: { n: 1 } },
        attached: {
          type: 'number',
          controls: { injectTo: handler, resetInteraction: true },
        },
      },
    },
    { attached: 2 },
  );
  const early = solver.solve(input);
  const late = solver.solve(input);
  if (early.kind !== 'solved' || late.kind !== 'solved')
    throw new Error('Expected both solutions');
  const priorDefaults = early.view.defaultPlaces;
  const priorLatent = early.view.latentDefaultPlaces;
  const priorValue = priorDefaults[0]?.value;
  const priorInjection = early.view.injects[0];
  const priorReset = early.view.resetInteraction[0];
  solver.solve({ ...input, nextInstance: input.nextInstance + 10 });
  expect(late.view.defaultPlaces).toEqual(priorDefaults);
  expect(late.view.latentDefaultPlaces).toEqual(priorLatent);
  expect(late.view.defaultDependencies).toEqual(early.view.defaultDependencies);
  expect(late.view.injects).toEqual(early.view.injects);
  expect(late.view.resetInteraction).toEqual(early.view.resetInteraction);
  expect(early.view.defaultPlaces).toBe(priorDefaults);
  expect(early.view.latentDefaultPlaces).toBe(priorLatent);
  expect(early.view.defaultPlaces[0]?.value).toBe(priorValue);
  expect(early.view.injects[0]).toBe(priorInjection);
  expect(early.view.resetInteraction[0]).toBe(priorReset);
  expect(early.view.injects).not.toBe(early.view.injects);
  const field = [...early.view.fields.values()].find(
    ({ context }) => context.dataPath === '/attached',
  );
  expect(field?.context).toBe(priorInjection?.context);
  expect(priorInjection?.handler).toBe(handler);
  expect(field?.injectDeclarations).toEqual([priorInjection?.rule.declaration]);
  expect(field?.injectDeclarations).not.toBe(field?.injectDeclarations);
});

it('retains separate default paths for active and inactive union alternatives', () => {
  const result = solver.solve(
    makeSolveInput(
      {
        type: 'object',
        controls: { discriminator: 'kind' },
        properties: { kind: { type: 'string' } },
        oneOf: [
          {
            properties: {
              kind: { const: 'open' },
              live: { type: 'string', default: 'live' },
            },
          },
          {
            properties: {
              kind: { const: 'closed' },
              latent: { type: 'string', default: 'latent' },
            },
          },
        ],
      },
      { kind: 'open' },
    ),
  );
  if (result.kind !== 'solved') throw new Error('Expected a complete solution');
  const { defaultPlaces, latentDefaultPlaces } = result.view;
  expect(latentDefaultPlaces.map(({ path }) => path)).toEqual([
    ['live'],
    ['latent'],
  ]);
  expect(defaultPlaces.map(({ path }) => path)).toEqual([['live']]);
  expect(latentDefaultPlaces[0]?.path).not.toBe(latentDefaultPlaces[1]?.path);
});

it('retains a supplied child in the object default proposed during mount', () => {
  const observedSolve = vi.spyOn(solver, 'solve');
  try {
    nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: {
          box: {
            type: 'object',
            properties: {
              keep: { type: 'number' },
              empty: { type: 'number' },
            },
            default: { keep: 1, empty: 2, extra: 3 },
          },
        },
      },
      defaultValue: { box: { keep: 4 } },
    });
    const result = observedSolve.mock.results[0];
    if (result?.type !== 'return' || result.value.kind !== 'solved')
      throw new Error('Expected the first mount solution');
    const proposal = result.value.view.defaultPlaces[0];
    expect(proposal?.path).toEqual(['box']);
    expect(proposal?.value).toStrictEqual({ keep: 4, empty: 2 });
  } finally {
    observedSolve.mockRestore();
  }
});

it('retains an own declaration getter for each field with attachments', () => {
  const handler = () => ({});
  const result = solver.solve(
    makeSolveInput(
      {
        type: 'object',
        properties: {
          a: { type: 'number', controls: { injectTo: handler } },
          b: { type: 'number', controls: { injectTo: handler } },
        },
      },
      { a: 1, b: 2 },
    ),
  );
  if (result.kind !== 'solved') throw new Error('Expected a complete solution');
  const getters = ['/a', '/b'].map((path, index) => {
    const field = [...result.view.fields.values()].find(
      ({ context }) => context.dataPath === path,
    );
    if (!field) throw new Error('Expected an attached field');
    const descriptor = Object.getOwnPropertyDescriptor(
      field,
      'injectDeclarations',
    );
    if (!descriptor?.get) throw new Error('Expected an own getter');
    expect(Reflect.ownKeys(descriptor)).toEqual([
      'get',
      'set',
      'enumerable',
      'configurable',
    ]);
    expect(descriptor.enumerable).toBe(true);
    expect(descriptor.configurable).toBe(true);
    expect(descriptor.set).toBeUndefined();
    expect(descriptor.get.name).toBe('get injectDeclarations');
    expect(field.injectDeclarations).toEqual([
      `#/properties${path}/controls/injectTo`,
    ]);
    expect(field.injectDeclarations).not.toBe(field.injectDeclarations);
    expect(result.view.injects[index]?.context).toBe(field.context);
    expect(result.view.injects[index]?.handler).toBe(handler);
    return descriptor.get;
  });
  expect(getters[0]).not.toBe(getters[1]);
});
