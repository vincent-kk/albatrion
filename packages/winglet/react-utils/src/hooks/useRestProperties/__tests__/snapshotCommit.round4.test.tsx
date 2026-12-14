import { Suspense, memo, startTransition, useState } from 'react';
import { act, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useRestProperties } from '../useRestProperties';
const neverSettles = new Promise<void>(() => {});

describe('render-time snapshot writes and abandoned renders (sibling of round-3 react-utils 2)', () => {
  const runRestScenario = async (withAbandonedTransition: boolean) => {
    let setValue = (_value: { title: string }) => {};
    let childRenders = 0;
    // The object itself is the prop, as when the stabilized rest object feeds a memoized child.
    const Child = memo((props: { options: { title: string } }) => {
      childRenders++;
      return <span>{props.options.title}</span>;
    });
    const Probe = () => {
      const [value, set] = useState({ title: 'A' });
      setValue = set;
      const rest = useRestProperties(value);
      if (value.title === 'B') throw neverSettles;
      return <Child options={rest} />;
    };
    render(
      <Suspense fallback="loading">
        <Probe />
      </Suspense>,
    );
    if (withAbandonedTransition)
      await act(async () => {
        startTransition(() => setValue({ title: 'B' }));
      });
    await act(async () => {
      setValue({ title: 'A' });
    });
    return { childRenders };
  };

  it('useRestProperties keeps the previous object for a shallow-equal input after an abandoned transition render', async () => {
    expect(await runRestScenario(true)).toEqual(await runRestScenario(false));
  });
});
