import { createRef } from 'react';

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { Form, type FormHandle } from '@/schema-form/components/Form';
import { ValidationMode } from '@/schema-form/core';

import { createValidationFrameClock } from '../helpers/createValidationFrameClock';

const issues = [
  { dataPath: '/a', message: 'a' },
  { dataPath: '/b', message: 'b' },
];

/** Each run is independently settled to expose both supersession orders. */
const mountAsync = () => {
  const clock = createValidationFrameClock();
  const ref = createRef<FormHandle>();
  const runs: {
    resolve: (value: typeof issues) => void;
    reject: (error: Error) => void;
  }[] = [];
  const validate = vi.fn(
    () =>
      new Promise<typeof issues>((resolve, reject) => {
        runs.push({ resolve, reject });
      }),
  );
  const onError = vi.fn();
  const host = vi.fn();
  vi.stubGlobal('reportError', host);
  render(
    <Form
      ref={ref}
      jsonSchema={{
        type: 'object',
        properties: { a: { type: 'string' }, b: { type: 'string' } },
      }}
      defaultValue={{ a: 'a', b: 'b' }}
      validationMode={ValidationMode.OnChange}
      validatorFactory={{
        compile: () => validate,
        compileGuard: () => () => true,
      }}
      onError={onError}
    >
      <span />
    </Form>,
  );
  const frames = async (count = 2) =>
    act(async () => {
      for (let index = 0; index < count; index++) {
        clock.frame();
        await clock.task();
      }
    });
  const complete = async (index: number, failure?: Error, verdict = issues) =>
    act(async () => {
      if (failure) runs[index].reject(failure);
      else runs[index].resolve(verdict);
      await clock.task();
    });
  return { ref, runs, validate, onError, host, frames, complete };
};

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('DR-13 gate avoids a fourth run when two writes supersede an async verdict', async () => {
  const mountedFixture = mountAsync();
  await mountedFixture.frames();
  await mountedFixture.complete(0, undefined, []);
  act(() => mountedFixture.ref.current!.findNode('/a')!.setValue('first'));
  await mountedFixture.frames();
  act(() => mountedFixture.ref.current!.findNode('/a')!.setValue('second'));
  await mountedFixture.frames();
  expect(mountedFixture.validate).toHaveBeenCalledTimes(3);
  await mountedFixture.complete(1);
  await mountedFixture.frames();
  await mountedFixture.complete(2);
  await mountedFixture.frames(3);
  expect(mountedFixture.validate).toHaveBeenCalledTimes(3);
});

it('DR-13 gate hands slot targets to a successor that resolves first', async () => {
  const mountedFixture = mountAsync();
  await mountedFixture.frames();
  act(() => mountedFixture.ref.current!.findNode('/a')!.resetSubtree());
  await mountedFixture.frames();
  await mountedFixture.complete(1);
  expect(mountedFixture.ref.current!.findNode('/b')!.errors).toHaveLength(1);
  await mountedFixture.complete(0);
  await mountedFixture.frames();
  expect(mountedFixture.validate).toHaveBeenCalledTimes(2);
});

it('DR-13 gate keeps the superseded cadence rejection silent and assigns both targets', async () => {
  const mountedFixture = mountAsync();
  await mountedFixture.frames();
  await mountedFixture.complete(0, undefined, []);
  act(() => mountedFixture.ref.current!.findNode('/a')!.resetSubtree());
  await mountedFixture.frames();
  act(() => mountedFixture.ref.current!.findNode('/b')!.resetSubtree());
  await mountedFixture.frames();
  await mountedFixture.complete(1, new Error('stale cadence'));
  await mountedFixture.complete(2);
  expect(mountedFixture.ref.current!.findNode('/a')!.errors).toHaveLength(1);
  expect(mountedFixture.ref.current!.findNode('/b')!.errors).toHaveLength(1);
  expect(mountedFixture.onError).not.toHaveBeenCalled();
  expect(mountedFixture.host).not.toHaveBeenCalled();
});

it('DR-13 gate reports the superseded slot rejection and hands its sibling target on', async () => {
  const mountedFixture = mountAsync();
  await mountedFixture.frames();
  act(() => mountedFixture.ref.current!.findNode('/a')!.resetSubtree());
  await mountedFixture.frames();
  await mountedFixture.complete(0, new Error('stale slot'));
  await mountedFixture.complete(1);
  expect(mountedFixture.ref.current!.findNode('/b')!.errors).toHaveLength(1);
  expect(mountedFixture.onError).toHaveBeenCalledOnce();
  expect(mountedFixture.host).toHaveBeenCalledOnce();
});

it('DR-13 gate preserves the cadence record while an explicit subtree verdict settles', async () => {
  const mountedFixture = mountAsync();
  await mountedFixture.frames();
  await mountedFixture.complete(0, undefined, []);
  act(() => mountedFixture.ref.current!.findNode('/a')!.resetSubtree());
  await mountedFixture.frames();
  const subtree = mountedFixture.ref.current!.findNode('/b')!.validate();
  await mountedFixture.complete(2);
  await subtree;
  act(() => mountedFixture.ref.current!.findNode('/b')!.resetSubtree());
  await mountedFixture.frames();
  await mountedFixture.complete(3);
  expect(mountedFixture.ref.current!.findNode('/a')!.errors).toHaveLength(1);
  await mountedFixture.complete(1);
});

it('DR-13 gate hands an explicit root run to a subtree successor', async () => {
  const mountedFixture = mountAsync();
  await mountedFixture.frames();
  await mountedFixture.complete(0, undefined, []);
  const explicit = mountedFixture.ref.current!.validate();
  act(() => mountedFixture.ref.current!.findNode('/a')!.resetSubtree());
  await mountedFixture.frames();
  await mountedFixture.complete(2);
  expect(mountedFixture.ref.current!.findNode('/b')!.errors).toHaveLength(1);
  await mountedFixture.complete(1);
  await explicit;
  await mountedFixture.frames();
  expect(mountedFixture.validate).toHaveBeenCalledTimes(3);
});

it('DR-13 gate preserves the pre-existing caller-only superseded subtree verdict', async () => {
  const mountedFixture = mountAsync();
  await mountedFixture.frames();
  await mountedFixture.complete(0, undefined, []);
  const subtree = mountedFixture.ref.current!.findNode('/a')!.validate();
  act(() => mountedFixture.ref.current!.findNode('/b')!.setValue('changed'));
  await mountedFixture.frames();
  await mountedFixture.complete(1);
  expect(await subtree).toHaveLength(2);
  expect(mountedFixture.ref.current!.findNode('/a')!.errors).toHaveLength(0);
  await mountedFixture.complete(2);
  expect(mountedFixture.ref.current!.findNode('/a')!.errors).toHaveLength(1);
});

it.each(['cadence-resolve', 'cadence-reject', 'root-resolve'] as const)(
  'DR-13 amendment 11 keeps the successor identity after %s and clears it on completion and dispose',
  async (owner) => {
    const mountedFixture = mountAsync();
    await mountedFixture.frames();
    await mountedFixture.complete(0, undefined, []);
    const root = mountedFixture.ref.current!.node!;
    const runtime = Reflect.get(root, 'runtime');
    let explicit: Promise<unknown> | undefined;
    if (owner === 'root-resolve') explicit = mountedFixture.ref.current!.validate();
    else act(() => mountedFixture.ref.current!.findNode('/a')!.resetSubtree());
    await mountedFixture.frames();
    act(() => mountedFixture.ref.current!.findNode('/b')!.resetSubtree());
    await mountedFixture.frames();
    const successor = runtime.activeValidationRun;
    expect(successor).toBeDefined();
    await mountedFixture.complete(
      1,
      owner === 'cadence-reject' ? new Error('older cadence') : undefined,
    );
    if (explicit) await explicit;
    expect(runtime.activeValidationRun).toBe(successor);
    act(() => mountedFixture.ref.current!.findNode('/a')!.resetSubtree());
    await mountedFixture.frames();
    await mountedFixture.complete(3);
    expect(mountedFixture.ref.current!.findNode('/b')!.errors).toHaveLength(1);
    await mountedFixture.complete(2);
    expect(runtime.activeValidationRun).toBeUndefined();
    act(() => mountedFixture.ref.current!.findNode('/a')!.resetSubtree());
    await mountedFixture.frames();
    expect(runtime.activeValidationRun).toBeDefined();
    act(() => mountedFixture.ref.current!.rebuild());
    expect(mountedFixture.ref.current!.node).not.toBe(root);
    expect(runtime.activeValidationRun).toBeUndefined();
    await mountedFixture.complete(4);
  },
);
