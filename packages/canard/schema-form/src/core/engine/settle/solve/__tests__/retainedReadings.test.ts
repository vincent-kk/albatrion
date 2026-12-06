import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { readFieldNodeRuntime } from '@/schema-form/__tests__/helpers/readFieldNodeRuntime';
import { isArrayNode } from '@/schema-form/core/surface';

import { readEngineCheckpoint } from '../../../__tests__/fixtures/readEngineCheckpoint';
import * as solver from '../solve';
import { settleEquations } from '../utils/graph/settleEquations';
import { CheckpointRows } from '../utils/projection/candidate/rows/CheckpointRows';
import { CheckpointSlots } from '../utils/projection/candidate/rows/CheckpointSlots';
import { PreorderContributors } from '../utils/projection/candidate/rows/PreorderContributors';
import { collectSolvedView } from '../utils/view/collectSolvedView';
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
  // Observed: the inject context, holding rootValue (the root output), is the authored handler's argument
  // (invokeInject.ts:40); the reset context assertions are the tip against itself.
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
    // Observed: the inject context, holding rootValue (the root output), is the authored handler's argument
    // (invokeInject.ts:40); the reset context assertions are the tip against itself.
    expect(result.view.injects[index]?.context).toBe(field.context);
    expect(result.view.injects[index]?.handler).toBe(handler);
    return descriptor.get;
  });
  expect(getters[0]).not.toBe(getters[1]);
});

it('keeps terminal slot keys in first occurrence order after a replacement', () => {
  const input = makeSolveInput(
    {
      type: 'object',
      properties: { z: { type: 'number' }, a: { type: 'number' } },
    },
    { z: 1, a: 2 },
  );
  const solution = settleEquations(input, false);
  const [first, second] = solution.root.children;
  if (!first || !second) throw new Error('Expected two projected fields');
  const firstSource = { value: 1 };
  const secondSource = { value: 2 };
  const replacement = { value: 3 };
  const { view } = collectSolvedView(input, {
    ...solution,
    root: {
      ...solution.root,
      children: [
        { ...first, terminalSource: firstSource },
        { ...second, terminalSource: secondSource },
        { ...first, terminalSource: replacement },
      ],
    },
  });
  expect(view.terminalSources?.size).toBe(2);
  expect([...view.terminalSources?.keys() ?? []]).toEqual([
    first.source.slot,
    second.source.slot,
  ]);
  expect(view.terminalSources?.get(first.source.slot)).toBe(replacement);
  expect(view.terminalSources?.get(second.source.slot)).toBe(secondSource);
});

it('moves a shared opening to its next live occurrence after the first withdraws', () => {
  const input = makeSolveInput(
    {
      type: 'object',
      properties: {
        a: { type: 'number' },
        b: { type: 'number' },
        c: { type: 'number' },
      },
    },
    { a: 1, b: 2, c: 3 },
  );
  const solution = settleEquations(input, false);
  const [first, second, third] = solution.root.children;
  if (!first || !second || !third)
    throw new Error('Expected three projected fields');
  const shared = { scopes: [['shared']], anchors: [] };
  const other = { scopes: [['other']], anchors: [] };
  const firstOpening = { ...first, openingLoad: shared };
  const secondOpening = { ...second, openingLoad: other };
  const thirdOpening = { ...third, openingLoad: shared };
  const before = collectSolvedView(input, {
    ...solution,
    root: {
      ...solution.root,
      children: [firstOpening, secondOpening, thirdOpening],
    },
  });
  const after = collectSolvedView(input, {
    ...solution,
    root: { ...solution.root, children: [first, secondOpening, thirdOpening] },
  });
  expect(before.view.loadProtection?.scopes).toEqual([['shared'], ['other']]);
  expect(after.view.loadProtection?.scopes).toEqual([['other'], ['shared']]);
  expect(before.view.loadProtection?.scopes).toEqual([['shared'], ['other']]);
});

it('keeps current context identity and the reset declaration path', () => {
  const schema = {
    type: 'object',
    properties: {
      changed: { type: 'number' },
      attached: {
        type: 'number',
        controls: {
          injectTo: () => ({}),
          resetInteraction: './changed === 2',
        },
      },
    },
  } as const;
  const observed = vi.spyOn(solver, 'solve');
  const [prior, next] = (() => {
    try {
      const root = nodeFromJSONSchema({
        jsonSchema: schema,
        defaultValue: { changed: 1, attached: 7 },
      });
      const prior = observed.mock.results.at(-1);
      const changed = root.find('/changed');
      if (!changed) throw new Error('Expected the unrelated field');
      changed.setValue(2);
      const next = observed.mock.results.at(-1);
      if (prior?.type !== 'return' || next?.type !== 'return' ||
        prior.value.kind !== 'solved' || next.value.kind !== 'solved')
        throw new Error('Expected both solutions');
      return [prior.value, next.value];
    } finally {
      observed.mockRestore();
    }
  })();
  const priorInjection = prior.view.injects[0];
  const priorReset = prior.view.resetInteraction[0];
  const injection = next.view.injects[0];
  const reset = next.view.resetInteraction[0];
  if (!priorInjection || !priorReset || !injection || !reset)
    throw new Error('Expected the injection and the reset');
  const field = next.view.fields.get(injection.rule.instance);
  const priorField = prior.view.fields.get(priorInjection.rule.instance);
  if (!field || !priorField) throw new Error('Expected the attached fields');
  // Observed: the inject context, holding rootValue (the root output), is the authored handler's argument
  // (invokeInject.ts:40); the reset context assertions are the tip against itself.
  expect(injection.context).toBe(field.context);
  expect(injection.context).not.toBe(priorInjection.context);
  expect(injection.context.rootValue).toBe(next.view.output);
  expect(field.context.schemaPath).toBe('#/properties/attached');
  expect(reset.context).not.toBe(field.context);
  expect(reset.context.schemaPath).toBe(
    '#/properties/attached/controls/resetInteraction',
  );
  expect(reset.context.rootValue).toBe(next.view.output);
  expect(priorField.context).toBe(priorInjection.context);
  expect(priorReset.context.rootValue).toBe(prior.view.output);
  expect(next.view.fields.get(injection.rule.instance)?.context).toBe(field.context);
  expect(next.view.injects[0]?.context).toBe(injection.context);
  expect(next.view.resetInteraction[0]?.context).toBe(reset.context);
  expect(field.context).not.toBe(priorField.context);
  expect(reset.context).not.toBe(priorReset.context);
});

it('pins attachment order and contexts in an unchanged subtree across an outside write', () => {
  const calls: string[] = [];
  const observe = (name: string) => () => {
    calls.push(name);
    return undefined;
  };
  const solve = vi.spyOn(solver, 'solve');
  const borrow = vi.spyOn(CheckpointRows.prototype, 'borrowPublication');
  try {
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: {
          outside: { type: 'number' },
          stable: {
            type: 'object',
            properties: {
              left: {
                type: 'number',
                controls: { injectTo: observe('left'), resetInteraction: '/outside === 2' },
              },
              right: {
                type: 'number',
                controls: { injectTo: observe('right'), resetInteraction: false },
              },
            },
          },
        },
      },
      defaultValue: { outside: 1, stable: { left: 7, right: 8 } },
    });
    const before = solve.mock.results.at(-1);
    expect(calls).toStrictEqual(['left', 'right']);
    const outside = root.find('/outside');
    if (!outside) throw new Error('Missing outside write target');
    borrow.mockClear();
    outside.setValue(2);
    expect(borrow.mock.results.some(({ type, value }) => type === 'return' && value === true)).toBe(true);
    const after = solve.mock.results.at(-1);
    if (before?.type !== 'return' || before.value.kind !== 'solved' ||
        after?.type !== 'return' || after.value.kind !== 'solved')
      throw new Error('Missing adjacent solved versions');
    expect(calls).toStrictEqual(['left', 'right']);
    const order = ['/stable/left', '/stable/right'];
    expect(after.value.view.injects.map(({ context }) => context.dataPath)).toStrictEqual(order);
    expect(after.value.view.resetInteraction.map(({ context }) => context.dataPath)).toStrictEqual(order);
    for (const [index, injector] of after.value.view.injects.entries()) {
      const field = after.value.view.fields.get(injector.rule.instance);
      const reset = after.value.view.resetInteraction[index];
      // Observed: the inject context, holding rootValue (the root output), is the authored handler's argument
      // (invokeInject.ts:40); the reset context assertions are the tip against itself.
      expect(injector.context).toBe(field?.context);
      expect(injector.context).not.toBe(before.value.view.injects[index]?.context);
      expect(injector.context.rootValue).toBe(after.value.view.output);
      expect(reset?.context).not.toBe(field?.context);
      expect(reset?.context).not.toBe(before.value.view.resetInteraction[index]?.context);
      expect(reset?.context).toBe(after.value.view.resetInteraction[index]?.context);
      expect(reset?.context.rootValue).toBe(after.value.view.output);
      expect(reset?.context.schemaPath).toBe(
        `#/properties/stable/properties/${index === 0 ? 'left' : 'right'}/controls/resetInteraction`,
      );
    }
  } finally {
    borrow.mockRestore();
    solve.mockRestore();
  }
});

it('keeps exact slot spellings and insertion order across sealed versions', () => {
  const first = new CheckpointSlots();
  const keys = ['p', 'p\u0000', 'p\ud800', 'p\ud83d\ude00', ''];
  keys.forEach((key, index) => first.set(key, index));
  const before = first.finish();
  const next = new CheckpointSlots(before);
  next.set('p\u0000', undefined);
  next.set('p\ud800', 9);
  const after = next.finish();
  expect([...before.keys()]).toEqual(keys);
  expect([...after.entries()]).toEqual([
    ['p', 0],
    ['p\ud800', 9],
    ['p\ud83d\ude00', 3],
    ['', 4],
  ]);
  expect(after.get('p\u0000')).toBeUndefined();
  expect(after.get('p\uffff')).toBeUndefined();
  expect(next.finish()).toBe(after);
});

it('limits contributor winners and key order to the reached prefix', () => {
  const first = new PreorderContributors<number>();
  first.enter();
  first.set('x', 1, false);
  first.enter();
  first.set('y', 2);
  first.enter();
  first.set('x', 3);
  first.enter();
  first.set('x', 4, false);
  first.finish();
  const next = new PreorderContributors(first);
  expect([...next]).toEqual([]);
  next.enter();
  expect(next.has('x')).toBe(false);
  next.set('x', 1, false);
  expect(next.get('x')).toBe(1);
  expect(next.size).toBe(1);
  next.enter();
  next.set('y', 2);
  expect([...next]).toEqual([['x', 1], ['y', 2]]);
  next.enter();
  next.set('x', 3);
  next.finish();
  expect(next.get('x')).toBe(3);
  expect([...first]).toEqual([['x', 3], ['y', 2]]);
});
