import { vi } from 'vitest';

type Invocation = (...args: unknown[]) => unknown;

const calls = vi.hoisted(() => vi.fn<Invocation>());

/** Invocations of the original selectPredicateTableChildren export during the probe. */
export const selectPredicateTableChildrenCalls = calls;

vi.mock(
  '../../../../settle/utils/compute/childSelection/gateSelection/selectPredicateTableChildren',
  async (load) => {
    const original = await load<{ selectPredicateTableChildren: Invocation }>();
    return {
      ...original,
      selectPredicateTableChildren: calls.mockImplementation(
        original.selectPredicateTableChildren,
      ),
    };
  },
);
