import { expect, it, vi } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { FieldNodeEventType } from '../../../record';
import {
  dispatchBatch,
  dispatchContextChange,
  dispatchMount,
  dispatchRemove,
  dispatchResetSubtree,
  dispatchSetValue,
  subscribeFieldNode,
} from '../../../write';

/** Build a real tree whose input can fail during expression evaluation or injection. */
const createDiagnosticsTree = () => {
  const { root, runtime } = createDispatchTree({
    type: 'object',
    properties: {
      input: {
        type: 'string',
        controls: {
          visible: '@.permit(../input)',
          injectTo: (value: unknown) =>
            value === 'inject' ? { '../missing': 1 } : {},
        },
      },
    },
  });
  runtime.context = {
    permit: (value: unknown) => {
      if (typeof value === 'string' && value.startsWith('expression'))
        throw Error('Expression failed');
      return true;
    },
  };
  const listener = vi.fn<(diagnostics: typeof runtime.diagnostics) => void>();
  subscribeFieldNode(root, ({ type }) => {
    if (type & FieldNodeEventType.UpdateDiagnostics)
      listener(runtime.diagnostics);
  });
  return { root, runtime, listener };
};

it('publishes failure, recovery, and a different failure at successive commits', () => {
  const { root, runtime, listener } = createDiagnosticsTree();
  expect(() => dispatchMount(root, { input: 'expression' })).toThrow(
    expect.objectContaining({ code: FormErrorCode.ExpressionThrew }),
  );
  expect(runtime.diagnostics).toMatchObject({
    status: 'degraded',
    cause: 'expression',
    commit: 1,
  });

  dispatchSetValue(root, { input: 'clean' });
  expect.soft(runtime.diagnostics).toEqual({ status: 'stable' });

  expect(() => dispatchSetValue(root, { input: 'inject' })).toThrow(
    expect.objectContaining({ code: FormErrorCode.InjectTargetMissing }),
  );
  expect(runtime.diagnostics).toMatchObject({
    status: 'degraded',
    cause: 'injectTarget',
    commit: 3,
  });
  expect(listener.mock.calls.map(([diagnostics]) => diagnostics)).toEqual([
    expect.objectContaining({
      status: 'degraded',
      cause: 'expression',
      commit: 1,
    }),
    { status: 'stable' },
    expect.objectContaining({
      status: 'degraded',
      cause: 'injectTarget',
      commit: 3,
    }),
  ]);
});

it('delivers a fresh diagnostics update for each recurring failure', () => {
  const { root, runtime, listener } = createDiagnosticsTree();
  dispatchMount(root, { input: 'clean' });

  for (const commit of [2, 3, 4]) {
    expect(() =>
      dispatchSetValue(root, { input: 'expression-' + commit }),
    ).toThrow(expect.objectContaining({ code: FormErrorCode.ExpressionThrew }));
    expect.soft(runtime.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'expression',
      commit,
    });
  }

  expect(
    listener.mock.calls.map(([diagnostics]) => diagnostics.commit),
  ).toEqual([2, 3, 4]);
});

it('publishes one diagnostics update when a batch with a failing second member closes', () => {
  const { root, runtime, listener } = createDiagnosticsTree();
  dispatchMount(root, { input: 'initial' });

  expect(() =>
    dispatchBatch(root, () => {
      dispatchSetValue(root, { input: 'clean' });
      dispatchSetValue(root, { input: 'expression' });
      expect.soft(runtime.diagnostics).toEqual({ status: 'stable' });
      expect(listener).not.toHaveBeenCalled();
      dispatchSetValue(root, { input: 'final' });
    }),
  ).toThrow(expect.objectContaining({ code: FormErrorCode.ExpressionThrew }));

  expect(runtime.diagnostics).toMatchObject({
    status: 'degraded',
    cause: 'expression',
    commit: 4,
  });
  expect(listener.mock.calls).toEqual([[runtime.diagnostics]]);
});

it('publishes stable diagnostics when a clean load follows a failure', () => {
  const { root, runtime, listener } = createDiagnosticsTree();
  expect(() => dispatchMount(root, { input: 'expression' })).toThrow();
  listener.mockClear();

  dispatchMount(root, { input: 'clean' });

  expect(runtime.diagnostics).toEqual({ status: 'stable' });
  expect(listener.mock.calls).toEqual([[runtime.diagnostics]]);
});

it('publishes stable diagnostics when a subtree reset restores a clean load', () => {
  const { root, runtime, listener } = createDiagnosticsTree();
  dispatchMount(root, { input: 'clean' });
  expect(() => dispatchSetValue(root, { input: 'expression' })).toThrow();
  listener.mockClear();

  dispatchResetSubtree(root);

  expect(runtime.diagnostics).toEqual({ status: 'stable' });
  expect(listener.mock.calls).toEqual([[runtime.diagnostics]]);
});

it('publishes failing mount diagnostics to a subscriber attached before mount', () => {
  const { root, runtime, listener } = createDiagnosticsTree();

  expect(() => dispatchMount(root, { input: 'expression' })).toThrow();

  expect(runtime.diagnostics).toMatchObject({
    status: 'degraded',
    cause: 'expression',
    commit: 1,
  });
  expect(listener.mock.calls).toEqual([[runtime.diagnostics]]);
});

it('keeps the same stable diagnostics and emits no update for consecutive clean operations', () => {
  const { root, runtime, listener } = createDiagnosticsTree();
  dispatchMount(root, { input: 'initial' });
  const diagnostics = runtime.diagnostics;

  dispatchSetValue(root, { input: 'clean' });
  dispatchMount(root, { input: 'other' });

  // Observed: queuePublishedChanges.ts:85 sends UpdateDiagnostics when the diagnostics object changes.
  expect(runtime.diagnostics).toBe(diagnostics);
  expect(listener).not.toHaveBeenCalled();
});

it('preserves a gate failure across skipped inputs and publishes changed contexts', () => {
  const { root, runtime } = createDispatchTree({
    type: 'object',
    properties: {
      g: { type: 'string' },
      b: { type: 'string', controls: { active: '@.permit(../g)' } },
    },
  });
  const permit = vi.fn((value: unknown) => {
    if (value === 'expression') throw Error('Expression failed');
    return true;
  });
  runtime.context = { permit };
  expect(() => dispatchMount(root, { g: 'expression' })).toThrow(
    expect.objectContaining({ code: FormErrorCode.ExpressionThrew }),
  );
  const failure = runtime.diagnostics;
  expect(failure).toMatchObject({
    status: 'degraded',
    cause: 'expression',
    commit: 1,
  });
  const listener = vi.fn();
  subscribeFieldNode(root, listener);
  permit.mockClear();

  dispatchContextChange(root, { permit });

  expect.soft(runtime.diagnostics).toBe(failure);
  expect.soft(runtime.commitNumber).toBe(1);
  expect.soft(permit).not.toHaveBeenCalled();
  expect.soft(listener).not.toHaveBeenCalled();

  expect(() => dispatchContextChange(root, { permit, changed: true })).toThrow(
    expect.objectContaining({ code: FormErrorCode.ExpressionThrew }),
  );
  expect(runtime.diagnostics).toMatchObject({
    status: 'degraded',
    cause: 'expression',
    commit: 2,
  });
  listener.mockClear();
  dispatchContextChange(root, { permit: () => true });
  expect(runtime.diagnostics).toEqual({ status: 'stable' });
  expect(
    listener.mock.calls.filter(
      ([event]) => event.type & FieldNodeEventType.UpdateDiagnostics,
    ),
  ).toHaveLength(1);
});

it('keeps degraded diagnostics when an array action has no valid position', () => {
  const { root, runtime } = createDispatchTree({
    type: 'array',
    items: { type: 'string', controls: { active: '@.permit()' } },
  });
  runtime.context = {
    permit: () => {
      throw Error('Expression failed');
    },
  };
  expect(() => dispatchMount(root, ['input'])).toThrow(
    expect.objectContaining({ code: FormErrorCode.ExpressionThrew }),
  );
  const failure = runtime.diagnostics;
  const listener = vi.fn();
  subscribeFieldNode(root, listener);

  dispatchRemove(root, 5);

  expect.soft(runtime.diagnostics).toBe(failure);
  expect.soft(runtime.commitNumber).toBe(1);
  expect(listener).not.toHaveBeenCalled();
});
