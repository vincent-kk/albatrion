import {
  type RefObject,
  StrictMode,
  Suspense,
  startTransition,
  useLayoutEffect,
  useState,
} from 'react';

import { act, render, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  type SnapshotComparator,
  useSnapshot,
  useSnapshotReference,
} from '../index';

type Input = { name: string; revision: number };
type OmitKeys = Set<keyof Input> | Array<keyof Input>;

function useValueReader(
  input: Input,
  omit?: OmitKeys,
  comparator?: SnapshotComparator<Input>,
) {
  const snapshot = useSnapshot(input, omit, comparator);
  return () => snapshot;
}

function useReferenceReader(
  input: Input,
  omit?: OmitKeys,
  comparator?: SnapshotComparator<Input>,
) {
  const reference = useSnapshotReference(input, omit, comparator);
  return () => reference.current;
}

describe.each([
  { name: 'useSnapshot', useReader: useValueReader },
  { name: 'useSnapshotReference', useReader: useReferenceReader },
])('$name comparison', ({ useReader }) => {
  const initial = { name: 'original', revision: 0 };

  it('retains the committed reference when the comparator equates different inputs', () => {
    const next = { name: 'changed', revision: 0 };
    const { result, rerender } = renderHook(
      ({ input }) => useReader(input, undefined, () => true),
      { initialProps: { input: initial } },
    );
    rerender({ input: next });
    expect(result.current()).toBe(initial);
  });

  it('adopts the new reference when the comparator distinguishes deep-equal inputs', () => {
    const next = { ...initial };
    const { result, rerender } = renderHook(
      ({ input }) => useReader(input, undefined, () => false),
      { initialProps: { input: initial } },
    );
    rerender({ input: next });
    expect(result.current()).toBe(next);
  });

  it('passes the original inputs and normalized omit keys to the comparator', () => {
    const next = { ...initial, revision: 1 };
    const comparator = vi.fn<SnapshotComparator<Input>>(
      (left, right, omit) =>
        left.name === right.name &&
        (omit?.has('revision') === true || left.revision === right.revision),
    );
    const { result, rerender } = renderHook(
      ({ input }) => useReader(input, ['revision'], comparator),
      { initialProps: { input: initial } },
    );
    rerender({ input: next });
    expect(comparator).toHaveBeenCalledWith(
      initial,
      next,
      new Set(['revision']),
    );
    expect(result.current()).toBe(initial);
  });

  it('captures the comparator and omit when the first actual comparison commits', () => {
    const mountComparator = vi.fn<SnapshotComparator<Input>>(() => false);
    const comparator = vi.fn<SnapshotComparator<Input>>(() => true);
    const omit = new Set<keyof Input>(['revision']);
    const next = { name: 'changed', revision: 1 };
    const { result, rerender } = renderHook(
      ({ input, omit, comparator }) => useReader(input, omit, comparator),
      {
        initialProps: {
          input: initial,
          omit: new Set<keyof Input>(),
          comparator: mountComparator,
        },
      },
    );
    expect(mountComparator).not.toHaveBeenCalled();
    rerender({ input: next, omit, comparator });

    expect(comparator.mock.calls[0]?.[2]).toBe(omit);
    expect(mountComparator).not.toHaveBeenCalled();
    expect(result.current()).toBe(initial);
  });

  it('ignores later policies even when the first comparison kept the same snapshot', () => {
    const comparator = vi.fn<SnapshotComparator<Input>>(() => true);
    const replacement = vi.fn(() => false);
    const omit = new Set<keyof Input>(['revision']);
    const { result, rerender } = renderHook(
      ({ input, omit, comparator }) => useReader(input, omit, comparator),
      { initialProps: { input: initial, omit, comparator } },
    );
    rerender({ input: { ...initial }, omit, comparator });

    const next = { name: 'changed', revision: 1 };
    rerender({
      input: next,
      omit: new Set<keyof Input>(['name']),
      comparator: replacement,
    });

    expect(comparator).toHaveBeenLastCalledWith(initial, next, omit);
    expect(replacement).not.toHaveBeenCalled();
    expect(result.current()).toBe(initial);
  });

  it('memoizes a retained candidate across renders with inline policies after capture', () => {
    const compare = vi.fn(() => true);
    const next = { ...initial };
    const { rerender } = renderHook(
      ({ input }) => useReader(input, ['revision'], () => compare()),
      { initialProps: { input: initial } },
    );
    rerender({ input: { ...initial } });
    rerender({ input: next });
    expect(compare).toHaveBeenCalled();
    compare.mockClear();

    rerender({ input: next });
    expect(compare).not.toHaveBeenCalled();

    rerender({ input: initial });
    expect(compare).not.toHaveBeenCalled();
  });
});

it('uses deep equality for the one- and two-argument forms of both hooks', () => {
  const initial = { name: 'original', revision: 0 };
  const { result, rerender } = renderHook(
    ({ input }) => ({
      snapshot: useSnapshot(input),
      omittedSnapshot: useSnapshot(input, ['revision']),
      reference: useSnapshotReference(input),
      omittedReference: useSnapshotReference(input, ['revision']),
    }),
    { initialProps: { input: initial } },
  );
  rerender({ input: { ...initial } });
  expect(result.current.snapshot).toBe(initial);
  expect(result.current.omittedSnapshot).toBe(initial);
  expect(result.current.reference.current).toBe(initial);
  expect(result.current.omittedReference.current).toBe(initial);

  const next = { ...initial, revision: 1 };
  rerender({ input: next });
  expect(result.current.snapshot).toBe(next);
  expect(result.current.omittedSnapshot).toBe(initial);
  expect(result.current.reference.current).toBe(next);
  expect(result.current.omittedReference.current).toBe(initial);
});

it('publishes neither a suspended first comparison nor its policy in StrictMode', async () => {
  type Phase = 'initial' | 'suspended' | 'committed' | 'later';

  const initial = { name: 'original', revision: 0 };
  const candidate = { name: 'changed', revision: 1 };
  const neverSettles = new Promise<void>(() => {});
  const abandonedComparator = vi.fn(() => false);
  const committedComparator = vi.fn(() => true);
  const finalComparator = vi.fn(() => false);
  const layoutSnapshots: Input[] = [];
  let committedRef: RefObject<Input> | undefined;
  let setPhase = (_phase: Phase) => {};

  function Probe() {
    const [phase, updatePhase] = useState<Phase>('initial');
    setPhase = updatePhase;
    const input =
      phase === 'initial'
        ? initial
        : phase === 'later'
          ? { name: 'later', revision: 2 }
          : candidate;
    const comparator =
      phase === 'suspended'
        ? abandonedComparator
        : phase === 'later'
          ? finalComparator
          : committedComparator;
    const reference = useSnapshotReference(
      input,
      phase === 'suspended' ? ['name'] : ['revision'],
      comparator,
    );
    useLayoutEffect(() => {
      committedRef = reference;
      layoutSnapshots.push(reference.current);
    });
    if (phase === 'suspended') throw neverSettles;
    return <span>{phase}</span>;
  }

  const view = render(
    <StrictMode>
      <Suspense fallback="loading">
        <Probe />
      </Suspense>
    </StrictMode>,
  );
  const reference = committedRef;

  await act(async () => {
    startTransition(() => setPhase('suspended'));
  });
  expect(view.container.textContent).toBe('initial');
  expect(committedRef?.current).toBe(initial);
  expect(abandonedComparator).toHaveBeenCalledWith(
    initial,
    candidate,
    new Set(['name']),
  );

  await act(async () => {
    setPhase('committed');
  });
  expect(view.container.textContent).toBe('committed');
  expect(committedComparator).toHaveBeenCalledWith(
    initial,
    candidate,
    new Set(['revision']),
  );
  expect(layoutSnapshots.at(-1)).toBe(initial);

  await act(async () => {
    setPhase('later');
  });
  expect(view.container.textContent).toBe('later');
  expect(finalComparator).not.toHaveBeenCalled();
  expect(committedRef).toBe(reference);
  expect(committedRef?.current).toBe(initial);
});
