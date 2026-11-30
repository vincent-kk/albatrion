import { expect, it, vi } from 'vitest';

import { FormWarningCode } from '@/schema-form/errors';

import { createDispatchTree } from '../../__tests__/fixtures/createDispatchTree';
import { step } from '../../__tests__/step-reference/step';
import {
  dispatchBatch,
  dispatchMount,
  dispatchResetForm,
  dispatchResetSubtree,
  dispatchSetValue,
} from '../../write';
import * as priorSettlement from '../utils/settlement/finishSettlement';

it('uses the aligned snapshot for subtree reset and the caller snapshot for form reset', () => {
  const schema = {
    type: 'object',
    properties: {
      scoped: { type: 'number' },
      sibling: { type: 'string' },
    },
  } as const;
  const initial = { scoped: 1, sibling: 'start' };
  const { root } = createDispatchTree(schema);
  dispatchMount(root, initial);
  const scope = root.__childrenByName__?.scoped;
  const sibling = root.__childrenByName__?.sibling;
  if (!scope || !sibling) throw Error('Expected both reset scope witnesses');
  const finish = vi.spyOn(priorSettlement, 'finishSettlement');
  try {
    dispatchSetValue(scope, 9);
    dispatchSetValue(sibling, 'updated');
    dispatchResetSubtree(scope);
    const mounted = step(schema, undefined, { kind: 'load', value: initial });
    const edited = step(schema, mounted.state, {
      path: '',
      value: { scoped: 9, sibling: 'updated' },
    });
    const reset = step(schema, edited.state, {
      kind: 'reset',
      path: '/scoped',
    });
    expect(root.__outputValue__).toEqual(reset.readings.get('')?.output);
    const next = { scoped: 4, sibling: 'replacement' };
    dispatchResetForm(root, next);
    const reloaded = step(schema, reset.state, { kind: 'load', value: next });
    expect(root.__outputValue__).toEqual(reloaded.readings.get('')?.output);
    expect(finish).not.toHaveBeenCalled();
  } finally {
    finish.mockRestore();
  }
});

it('reuses the matching public binding when a reload changes earlier item counts', () => {
  const schema = {
    type: 'object',
    properties: {
      list: { type: 'array', items: { type: 'number' } },
      box: { type: 'object', properties: { count: { type: 'number' } } },
    },
  } as const;
  const initial = { list: [1, 2, 3], box: { count: 4 } };
  const next = { list: [], box: { count: 4 } };
  const { root } = createDispatchTree(schema);
  dispatchMount(root, initial);
  const live = root.__childrenByName__?.box?.__childrenByName__?.count;
  if (!live) throw Error('Expected a numeric record at the authored binding');
  dispatchResetForm(root, next);
  const baseline = step(schema, undefined, { kind: 'load', value: initial });
  const reference = step(schema, baseline.state, { kind: 'load', value: next });
  expect(root.__outputValue__).toEqual(reference.readings.get('')?.output);
  expect(root.__childrenByName__?.box?.__childrenByName__?.count).toBe(live);
  expect(live.behavior.type).toBe('number');
});

it('publishes each settled batch member and runs its reactions at the call', () => {
  const calls: unknown[] = [];
  const schema = {
    type: 'object',
    properties: {
      a: {
        type: 'number',
        controls: {
          injectTo: (value: unknown) => {
            calls.push(value);
          },
        },
      },
      b: { type: 'number' },
    },
  } as const;
  const { root } = createDispatchTree(schema);
  dispatchMount(root, { a: 0, b: 0 });
  const a = root.__childrenByName__?.a;
  const b = root.__childrenByName__?.b;
  if (!a || !b) throw Error('Expected both batch targets');
  const initial = { a: 0, b: 0 };
  const loaded = step(schema, undefined, { kind: 'load', value: initial });
  const members = [
    { path: '/a', value: 1 },
    { path: '/a', value: 2 },
    { path: '/b', value: 3 },
  ];
  calls.length = 0;
  const reference = step(schema, loaded.state, { kind: 'batch', writes: members });
  const referenceCalls = calls.splice(0);
  calls.length = 0;
  const finish = vi.spyOn(priorSettlement, 'finishSettlement');
  try {
    dispatchBatch(root, () => {
      dispatchSetValue(a, 1);
      expect(root.__outputValue__).toEqual({ a: 1, b: 0 });
      dispatchSetValue(a, 2);
      dispatchSetValue(b, 3);
      expect(root.__outputValue__).toEqual(reference.readings.get('')?.output);
    });
    expect(root.__outputValue__).toEqual({ a: 2, b: 3 });
    expect(calls).toEqual(referenceCalls);
    expect(finish).not.toHaveBeenCalled();
  } finally {
    finish.mockRestore();
  }
});

it.each([false, true])(
  'reports a detached held reset once (batch=%s)',
  (batch) => {
    const schema = {
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        scope: {
          type: 'object',
          controls: { active: '../open' },
          properties: { value: { type: 'string' } },
        },
      },
    };
    const initial = { open: true, scope: { value: 'kept' } };
    const report = vi.fn();
    const { root } = createDispatchTree(schema, undefined, undefined, {
      hasConsumer: () => true,
      report,
    });
    dispatchMount(root, initial);
    report.mockClear();
    const { open, scope } = root.__childrenByName__ ?? {};
    if (!open || !scope) throw Error('Expected a mounted scope');
    const close = () => dispatchSetValue(open, false);
    if (batch)
      dispatchBatch(root, () => {
        close();
        dispatchResetSubtree(scope);
        expect(report).not.toHaveBeenCalled();
      });
    else {
      close();
      dispatchResetSubtree(scope);
    }
    const loaded = step(schema, undefined, { kind: 'load', value: initial });
    const instance = loaded.readings.get('/scope')?.instance;
    if (instance === undefined) throw new Error('Expected reference lifetime');
    const closed = step(schema, loaded.state, { path: '/open', value: false });
    const reset = step(schema, closed.state, { kind: 'resetHeld', instance });
    expect(reset.warnings).toEqual(['detached-write']);
    expect(root.__outputValue__).toEqual(reset.readings.get('')?.output);
    expect(report.mock.calls).toEqual([
      [
        expect.objectContaining({
          code: FormWarningCode.DetachedNodeWrite,
          path: '/scope',
        }),
      ],
    ]);
  },
);
