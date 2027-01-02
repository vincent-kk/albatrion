import { Suspense, startTransition, useState } from 'react';

import { act, render, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useSnapshot } from '../useSnapshot';

describe('useSnapshot', () => {
  it('should return a snapshot of the object', () => {
    const object = { value: 'test' };
    const { result } = renderHook(() => useSnapshot(object));

    expect(result.current).toBe(object);
  });

  it('should return a new snapshot when the object changes', () => {
    const object1 = { value: 'test1' };
    const object2 = { value: 'test2' };
    const { result, rerender } = renderHook(({ value }) => useSnapshot(value), {
      initialProps: { value: object1 },
    });

    expect(result.current).toBe(object1);

    rerender({ value: object2 });
    expect(result.current).toBe(object2);
  });

  it('should be able to exclude specific properties via the omit option', () => {
    const object = { value: 'test', excluded: 'excluded' };
    const { result } = renderHook(() => useSnapshot(object, ['excluded']));

    expect(result.current).toBe(object);
  });
});

describe('useSnapshot and useSnapshotReference hooks', () => {
  describe('useSnapshot', () => {
    it('should return the same value for the same object', () => {
      const obj = { a: 1, b: 2 };
      const { result, rerender } = renderHook(() => useSnapshot(obj));

      const firstValue = result.current;
      rerender();
      const secondValue = result.current;

      expect(firstValue).toBe(secondValue);
    });

    it('should return a new value when an empty object changes to an empty array', () => {
      const { result, rerender } = renderHook(
        ({ obj }) => useSnapshot(obj as any),
        { initialProps: { obj: {} } },
      );

      const firstValue = result.current;
      rerender({ obj: [] });
      const secondValue = result.current;

      expect(firstValue).not.toBe(secondValue);
    });
  });
});

describe('useSnapshot under concurrent rendering', () => {
  it('should not keep a snapshot written by a render React discarded', () => {
    const committedPayload = { tag: 'A' };
    const transitionPayload = { tag: 'B' };
    const neverResolves = new Promise<never>(() => {});
    const observed: Array<{ prop: string; rendered: string }> = [];

    let bumpProbe = () => {};
    let startSuspendingTransition = () => {};

    const Suspender = ({ suspended }: { suspended: boolean }) => {
      if (suspended) throw neverResolves;
      return null;
    };

    const Probe = ({ payload }: { payload: { tag: string } }) => {
      const [, setTick] = useState(0);
      bumpProbe = () => setTick((tick) => tick + 1);
      const snapshot = useSnapshot(payload);
      observed.push({ prop: payload.tag, rendered: snapshot.tag });
      return <span>{snapshot.tag}</span>;
    };

    const App = () => {
      const [state, setState] = useState({
        suspended: false,
        payload: committedPayload,
      });
      startSuspendingTransition = () =>
        setState({ suspended: true, payload: transitionPayload });
      return (
        <Suspense fallback={<span>loading</span>}>
          <Probe payload={state.payload} />
          <Suspender suspended={state.suspended} />
        </Suspense>
      );
    };

    render(<App />);

    // Renders Probe with the new payload, then suspends and is thrown away.
    act(() => {
      startTransition(startSuspendingTransition);
    });

    // An urgent update re-renders Probe from the still-committed payload.
    act(() => {
      bumpProbe();
    });

    // Every render must report the payload it was actually given.
    expect(observed.filter(({ prop, rendered }) => prop !== rendered)).toEqual(
      [],
    );
  });
});
