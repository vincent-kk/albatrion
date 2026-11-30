import { expect, it, vi } from 'vitest';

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

it('settles the composed batch value once with the caller marks still hidden', () => {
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
  calls.length = 0;
  const finish = vi.spyOn(priorSettlement, 'finishSettlement');
  try {
    dispatchBatch(root, () => {
      dispatchSetValue(a, 1);
      dispatchSetValue(a, 2);
      dispatchSetValue(b, 3);
      expect(root.__outputValue__).toEqual({ a: 0, b: 0 });
    });
    expect(root.__outputValue__).toEqual({ a: 2, b: 3 });
    expect(calls).toEqual([2]);
    expect(finish).not.toHaveBeenCalled();
  } finally {
    finish.mockRestore();
  }
});
