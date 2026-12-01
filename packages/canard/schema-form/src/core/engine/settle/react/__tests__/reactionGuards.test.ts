import { expect, it, vi } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { blueprint } from '../../../blueprint';
import type { DefaultPlace, InjectAttachment } from '../../types/solvedState';
import { selectDefault } from '../utils/defaults/selectDefault';
import { collectInjects } from '../utils/injects/collectInjects';
import { freezeObservation } from './fixtures/freezeObservation';
import { makeInjectionView } from './fixtures/makeInjectionView';
import { makeReactionView } from './fixtures/makeReactionView';

it('reactions cannot mutate the solved view', () => {
  const defaultPlace: DefaultPlace = freezeObservation({
    rule: { instance: 1, declaration: 'default', schemaPath: '#' },
    slot: 'source',
    path: ['source'],
    order: [0],
    preorder: 0,
    arrayPositions: [],
    value: { child: true },
    isEffective: true,
  });
  const input = { nested: { kept: 1 } };
  const view = freezeObservation({
    ...makeInjectionView(input, [
      () => {
        throw new Error('rejected');
      },
    ]),
    defaultPlaces: [defaultPlace],
  });
  const baseline = freezeObservation(makeReactionView());
  const marks = freezeObservation(new Set<string>());
  const installed = freezeObservation(new Set<string>());
  const load = freezeObservation({ scopes: [[]], anchors: [] });
  expect(selectDefault(view, baseline, marks, installed, load)?.value).toEqual({
    child: true,
  });
  const layer = collectInjects(baseline, view);
  expect(layer.collectWrites().evaluations[0].error?.code).toBe(
    FormErrorCode.ExpressionThrew,
  );
  expect(view.fields.get(1)?.output).toEqual({ nested: { kept: 1 } });
  expect(view.defaultPlaces).toEqual([defaultPlace]);
  expect(baseline.fields.size).toBe(0);
  expect(marks.size + installed.size).toBe(0);
});

it('handler mutations cannot change form readings', () => {
  const schemaFunction = Object.assign(() => true, { label: 'schema' });
  const contextFunction = () => 'provider';
  const source = { data: { message: 'observed' } };
  const metadata = { field: { label: 'field' }, schemaFunction };
  const formContext = { data: { message: 'observed' }, contextFunction };
  const returned = { data: { message: 'returned' } };
  const writer = vi.fn<InjectAttachment['handler']>((value, context) => {
    expect(Reflect.set(objectAt(value, 'data'), 'message', 'changed')).toBe(
      true,
    );
    expect(
      Reflect.set(objectAt(context.context, 'data'), 'message', 'changed'),
    ).toBe(true);
    expect(
      Reflect.set(objectAt(context.jsonSchema, 'field'), 'label', 'changed'),
    ).toBe(true);
    expect(
      Reflect.set(
        objectAt(context.jsonSchema, 'schemaFunction'),
        'label',
        'changed',
      ),
    ).toBe(true);
    expect(
      Reflect.set(
        objectAt(context.parentValue, 'source', 'data'),
        'message',
        'changed',
      ),
    ).toBe(true);
    expect(
      Reflect.set(
        objectAt(context.rootValue, 'source', 'data'),
        'message',
        'changed',
      ),
    ).toBe(true);
    return { '/result': returned };
  });
  const reader = vi.fn<InjectAttachment['handler']>(() => undefined);
  const view = freezeObservation(
    makeInjectionView(source, [writer, reader], {
      jsonSchema: metadata,
      context: formContext,
    }),
  );
  const result = collectInjects(makeReactionView(), view).collectWrites();
  expect(result.evaluations.every(({ error }) => !error)).toBe(true);
  expect(reader).toHaveBeenCalledExactlyOnceWith(
    source,
    expect.objectContaining({
      context: formContext,
      jsonSchema: {
        field: { label: 'field' },
        schemaFunction: expect.any(Function),
      },
      parentValue: { source },
      rootValue: { source },
    }),
  );
  const [input, context] = reader.mock.calls[0];
  expect(input).not.toBe(source);
  expect(context.context.data).not.toBe(formContext.data);
  expect(context.context.contextFunction).toBe(contextFunction);
  expect(
    Reflect.get(objectAt(context.jsonSchema, 'schemaFunction'), 'label'),
  ).toBeUndefined();
  expect(schemaFunction.label).toBe('schema');
  returned.data.message = 'changed';
  expect(result.writes[0].value).toEqual({ data: { message: 'returned' } });
});

it('keeps declaration order when the adapter reverses independent places', () => {
  const defaults: DefaultPlace[] = ['authored-first', 'authored-second'].map(
    (name, order) => ({
      rule: { instance: order + 1, declaration: name, schemaPath: '#/' + name },
      slot: name,
      path: [name],
      value: name,
      order: [0, order],
      preorder: order,
      arrayPositions: [],
      isEffective: true,
    }),
  );
  const baseline = makeReactionView();
  const before = selectDefault(
    makeReactionView({ defaultPlaces: defaults }),
    baseline,
    new Set(),
    new Set(),
  );
  const after = selectDefault(
    makeReactionView({ defaultPlaces: [...defaults].reverse() }),
    baseline,
    new Set(),
    new Set(),
  );
  expect(before?.value).toBe('authored-first');
  expect(after).toEqual(before);
});

it('gives the default writer its own copy of the selected value', () => {
  const value = { nested: { amount: 1 } };
  const view = makeReactionView({
    defaultPlaces: [
      {
        rule: { instance: 1, declaration: 'source', schemaPath: '#' },
        slot: 'source',
        path: ['source'],
        value,
        order: [0],
        preorder: 0,
        arrayPositions: [],
        isEffective: true,
      },
    ],
  });
  const write = selectDefault(view, makeReactionView(), new Set(), new Set());

  expect(write?.value).toEqual(value);
  expect(write?.value).not.toBe(value);
  expect(Reflect.set(objectAt(write?.value, 'nested'), 'amount', 2)).toBe(true);
  expect(value.nested.amount).toBe(1);
});

it('waits through an ineffective default without consuming its mark', () => {
  const paths = ['waiting', 'ineffective', 'prerequisite'];
  const defaultPlaces = paths.map(
    (slot, index): DefaultPlace => ({
      rule: { instance: index + 1, declaration: slot, schemaPath: '#/' + slot },
      slot,
      path: [slot],
      value: slot,
      order: [index],
      preorder: index,
      arrayPositions: [],
      isEffective: index !== 1,
    }),
  );
  const defaultDependencies = paths.slice(0, -1).map((waitingSlot, index) => ({
    waiting: [waitingSlot],
    waitingSlot,
    prerequisite: [paths[index + 1]],
    prerequisiteSlot: paths[index + 1],
  }));
  const view = freezeObservation(
    makeReactionView({ defaultPlaces, defaultDependencies }),
  );
  const baseline = makeReactionView();
  const marks = new Set<string>();
  expect(selectDefault(view, baseline, marks, new Set())?.origin.slot).toBe(
    'prerequisite',
  );
  expect(marks.size).toBe(0);
  marks.add('prerequisite');
  marks.add('waiting');
  expect(selectDefault(view, baseline, marks, new Set())).toBeUndefined();
  expect(marks.has('ineffective')).toBe(false);
});

it('exposes the firing set before invoking a layer refused at its 65th charge', () => {
  const handler = vi.fn(() => ({ '/result': true }));
  const view = makeInjectionView(true, [handler, handler]);
  const layer = collectInjects(makeReactionView(), view);
  const priorCharges = new Map([[view.injects[1].rule.declaration, 64]]);
  const canCharge = layer.firings.every(
    ({ declaration }) => (priorCharges.get(declaration) ?? 0) < 64,
  );
  expect(layer.firings).toEqual(view.injects.map(({ rule }) => rule));
  expect(canCharge).toBe(false);
  if (canCharge) layer.collectWrites();
  expect(handler).not.toHaveBeenCalled();
});

it('retains overlapping writes and return positions while omitting undefined entries', () => {
  const view = makeInjectionView(true, [
    () => [
      ['../mixed', []],
      ['/ignored', undefined],
      ['../mixed/0', null],
    ],
    () => ({ '../mixed': { '0': true } }),
  ]);
  const { writes, evaluations } = collectInjects(
    makeReactionView(),
    view,
  ).collectWrites();
  expect(
    writes.map(({ target, value, origin }) => [
      target,
      value,
      origin.returnIndex,
    ]),
  ).toEqual([
    [{ segments: ['mixed'] }, [], 0],
    [{ segments: ['mixed', '0'] }, null, 2],
    [{ segments: ['mixed'] }, { '0': true }, 0],
  ]);
  expect(evaluations.every(({ error }) => !error)).toBe(true);
});

it.each([null, undefined])(
  'treats a whole %s handler return as a successful evaluation without writes',
  (returned) => {
    const view = makeInjectionView(true, [() => returned]);
    const layer = collectInjects(makeReactionView(), view);
    const { instance, declaration } = view.injects[0].rule;

    expect(layer.firings).toEqual([view.injects[0].rule]);
    expect(layer.collectWrites()).toEqual({
      writes: [],
      evaluations: [{ instance, declaration }],
    });
  },
);

it('fires a virtual attachment with absence and stays quiet when its tuple changes', () => {
  const handler = vi.fn<InjectAttachment['handler']>(() => undefined);
  const before = makeInjectionView(undefined, [handler], {}, ['before']);
  const after = makeInjectionView(undefined, [handler], {}, ['after']);
  collectInjects(makeReactionView(), before).collectWrites();
  expect(handler.mock.calls[0][0]).toBeUndefined();
  expect(collectInjects(before, after).firings).toEqual([]);
  expect(handler).toHaveBeenCalledOnce();
});

it('treats the same published value with reordered keys as an unchanged input', () => {
  const handler = vi.fn(() => undefined);
  const before = makeInjectionView({ first: NaN, second: 2 }, [handler]);
  const after = makeInjectionView({ second: 2, first: NaN }, [handler]);
  expect(collectInjects(before, after).firings).toEqual([]);
});

it('preserves non-enumerable own keys when detaching a returned whole value', () => {
  const returned = Object.defineProperty({}, 'declared', {
    value: { count: 1 },
    enumerable: false,
  });
  const view = makeInjectionView(
    true,
    [() => ({ '/result': returned })],
    {},
    true,
    ['source'],
    { type: 'object', properties: { declared: { type: 'object' } } },
  );
  const { root } = blueprint(view.injects[0].context.rootJSONSchema);
  const { writes } = collectInjects(
    makeReactionView(),
    view,
    root,
  ).collectWrites();
  const copy = objectAt(writes[0].value);
  expect(copy).not.toBe(returned);
  expect(Object.keys(copy)).toEqual([]);
  expect(Object.getOwnPropertyDescriptor(copy, 'declared')).toMatchObject({
    value: { count: 1 },
    enumerable: false,
  });
  expect(objectAt(copy, 'declared')).not.toBe(objectAt(returned, 'declared'));
});

it('omits an undeclared non-enumerable key without reading its getter', () => {
  const getter = vi.fn(() => ({ count: 1 }));
  const returned = Object.defineProperty({}, 'declared', { get: getter });
  const view = makeInjectionView(true, [() => ({ '/result': returned })]);

  const { writes } = collectInjects(makeReactionView(), view).collectWrites();

  expect(writes[0]?.value).toEqual({});
  expect(writes[0]?.value).not.toHaveProperty('declared');
  expect(getter).not.toHaveBeenCalled();
});

/**
 * Read a nested handler argument that must be mutable data or a callable delegate.
 * @param value - Handler argument at the root of the requested access.
 * @param path - Own member names on that argument.
 * @returns The object at the selected path.
 */
function objectAt(value: unknown, ...path: PropertyKey[]): object {
  if (
    value === null ||
    (typeof value !== 'object' && typeof value !== 'function')
  )
    throw new TypeError('Expected an object to mutate');
  if (path.length === 0) return value;
  const [key, ...rest] = path;
  return objectAt(Reflect.get(value, key), ...rest);
}
