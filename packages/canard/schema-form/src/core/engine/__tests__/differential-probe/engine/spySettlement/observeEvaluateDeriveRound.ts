import { vi } from 'vitest';

type Invocation = (...args: unknown[]) => unknown;

const calls = vi.hoisted(() => vi.fn<Invocation>());

/** Invocations of the original evaluateDeriveRound export during the probe. */
export const evaluateDeriveRoundCalls = calls;

vi.mock(
  '../../../../derive/evaluateDeriveRound/evaluateDeriveRound',
  async (load) => {
    const original = await load<{ evaluateDeriveRound: Invocation }>();
    return {
      ...original,
      evaluateDeriveRound: calls.mockImplementation(
        original.evaluateDeriveRound,
      ),
    };
  },
);
