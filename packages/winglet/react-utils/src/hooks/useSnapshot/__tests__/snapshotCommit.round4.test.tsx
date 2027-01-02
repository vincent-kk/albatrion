import { Suspense, startTransition, useEffect, useState } from 'react';
import { act, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSnapshot } from '../useSnapshot';
const neverSettles = new Promise<void>(() => {});

describe('render-time snapshot writes and abandoned renders (sibling of round-3 react-utils 2)', () => {
  const runSnapshotScenario = async (withAbandonedTransition: boolean) => {
    let setValue = (_value: { q: string }) => {};
    const effectRuns: Array<{ q: string }> = [];
    const Probe = () => {
      const [value, set] = useState({ q: 'A' });
      setValue = set;
      const snapshot = useSnapshot(value);
      useEffect(() => {
        effectRuns.push(snapshot);
      }, [snapshot]);
      if (value.q === 'B') throw neverSettles;
      return <span>{value.q}</span>;
    };
    const view = render(
      <Suspense fallback="loading">
        <Probe />
      </Suspense>,
    );
    if (withAbandonedTransition)
      await act(async () => {
        startTransition(() => setValue({ q: 'B' }));
      });
    // An urgent update whose content equals the committed snapshot.
    await act(async () => {
      setValue({ q: 'A' });
    });
    return {
      shown: view.container.textContent,
      effectRuns: effectRuns.length,
      sameIdentity: effectRuns[effectRuns.length - 1] === effectRuns[0],
    };
  };

  it('control: useSnapshot keeps its identity for an equal input without an abandoned render', async () => {
    expect(await runSnapshotScenario(false)).toEqual({
      shown: 'A',
      effectRuns: 1,
      sameIdentity: true,
    });
  });

  it('useSnapshot keeps its identity for an equal input after an abandoned transition render', async () => {
    expect(await runSnapshotScenario(true)).toEqual(await runSnapshotScenario(false));
  });
});
