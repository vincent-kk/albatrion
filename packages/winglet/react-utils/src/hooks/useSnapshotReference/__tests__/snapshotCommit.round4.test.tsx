import { type RefObject, Suspense, startTransition, useLayoutEffect, useState } from 'react';
import { act, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSnapshotReference } from '../useSnapshotReference';
const neverSettles = new Promise<void>(() => {});

describe('render-time snapshot writes and abandoned renders (sibling of round-3 react-utils 2)', () => {
  it('useSnapshotReference: an event handler reads the committed snapshot, not a suspended transition', async () => {
    let setValue = (_value: { q: string }) => {};
    let committedRef: RefObject<{ q: string }> | null = null;
    const Probe = () => {
      const [value, set] = useState({ q: 'A' });
      setValue = set;
      const ref = useSnapshotReference(value);
      useLayoutEffect(() => {
        committedRef = ref;
      });
      if (value.q === 'B') throw neverSettles;
      return <span>{value.q}</span>;
    };
    const view = render(
      <Suspense fallback="loading">
        <Probe />
      </Suspense>,
    );
    await act(async () => {
      startTransition(() => setValue({ q: 'B' }));
    });
    expect({
      shown: view.container.textContent,
      handled: committedRef!.current.q,
    }).toEqual({ shown: 'A', handled: 'A' });
  });
});
