import { afterEach, expect, it, vi } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';
import { FormErrorCode } from '@/schema-form/errors';

afterEach(() => {
  vi.restoreAllMocks();
});

/**
 * Build a form whose `trigger` handler runs the current action.
 * @param report - Error reporter of the form.
 * @returns The mounted root, its runtime and a setter for the action.
 */
const makeHandlerForm = (report: () => void) => {
  let action = (): void => {};
  const { root, runtime } = makeFieldNodeTree(
    {
      type: 'object',
      properties: {
        trigger: {
          type: 'boolean',
          controls: {
            inject: () => {
              action();
              return {};
            },
          },
        },
        stable: { type: 'string' },
        list: { type: 'array', items: { type: 'string' } },
      },
    },
    { errorReporter: { hasConsumer: () => true, report } },
  );
  root.setValue({ trigger: true, stable: 'unchanged', list: ['first'] });
  return {
    root,
    runtime,
    setAction: (next: () => void) => {
      action = next;
    },
  };
};

it.each([
  ['a write to the handler field', '/trigger', 'setValue', ['illegal']],
  ['a write to another field', '/stable', 'setValue', ['illegal']],
  ['push', '/list', 'push', ['illegal']],
  ['pop', '/list', 'pop', []],
  ['insert', '/list', 'insert', [0, 'illegal']],
  ['remove', '/list', 'remove', [0]],
  ['update', '/list', 'update', [0, 'illegal']],
  ['clear', '/list', 'clear', []],
  ['a reset of the handler field', '/trigger', 'resetSubtree', []],
  ['a reset of the root', '', 'resetSubtree', []],
] as const)('refuses %s in an inject handler', (_, path, method, args) => {
  const report = vi.fn();
  const { root, runtime, setAction } = makeHandlerForm(report);
  const target = path === '' ? root : root.find(path)!;
  const call: unknown = Reflect.get(target, method);
  if (typeof call !== 'function') throw new Error('Expected ' + method);
  const commit = Reflect.get(runtime, 'commitNumber');
  const attempt = vi.fn(() => {
    Reflect.apply(call, target, args);
  });
  setAction(attempt);
  root.find('/trigger')!.setValue(false);
  expect(attempt).toHaveBeenCalledOnce();
  expect(root.value).toEqual({
    trigger: false,
    stable: 'unchanged',
    list: ['first'],
  });
  expect(Reflect.get(runtime, 'commitNumber')).toBe(commit + 1);
  expect(report).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      level: 'warning',
      code: FormErrorCode.WriteInObserver,
      path: target.path,
    }),
  );
});

it('refuses a batch in an inject handler without calling it', () => {
  const report = vi.fn();
  const batch = vi.fn();
  const { root, runtime, setAction } = makeHandlerForm(report);
  const commit = Reflect.get(runtime, 'commitNumber');
  setAction(() => root.batch(batch));
  root.find('/trigger')!.setValue(false);
  expect(batch).not.toHaveBeenCalled();
  expect(Reflect.get(runtime, 'commitNumber')).toBe(commit + 1);
  expect(report).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ code: FormErrorCode.WriteInObserver }),
  );
});

it('does not recursively report a refused write from the error reporter', () => {
  const ownerless = vi.spyOn(console, 'error').mockImplementation(() => {});
  let attempt = (): void => {};
  const report = vi.fn(() => attempt());
  const { root, setAction } = makeHandlerForm(report);
  attempt = () => root.find('/stable')!.setValue('illegal');
  setAction(() => attempt());
  expect(() => root.find('/trigger')!.setValue(false)).toThrow(
    expect.objectContaining({ code: FormErrorCode.WriteInObserver }),
  );
  expect(root.value).toEqual({
    trigger: false,
    stable: 'unchanged',
    list: ['first'],
  });
  expect(report).toHaveBeenCalledTimes(1);
  expect(ownerless).not.toHaveBeenCalled();
});

it('reports both the refused write and the failure of a handler that writes and then throws', () => {
  const report = vi.fn();
  const cause = new Error('handler failed');
  const { root, setAction } = makeHandlerForm(report);
  setAction(() => {
    root.find('/stable')!.setValue('illegal');
    throw cause;
  });
  expect(() => root.find('/trigger')!.setValue(false)).toThrow(
    expect.objectContaining({ code: FormErrorCode.ExpressionThrew }),
  );
  expect(root.find('/stable')!.value).toBe('unchanged');
  expect(
    report.mock.calls.filter(
      ([record]) => record.code === FormErrorCode.WriteInObserver,
    ),
  ).toHaveLength(1);
  expect(report).toHaveBeenCalledWith(
    expect.objectContaining({
      code: FormErrorCode.ExpressionThrew,
      details: expect.objectContaining({ cause, path: '/trigger' }),
    }),
  );
});
