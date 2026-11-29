import { vi } from 'vitest';

type Invocation = (...args: unknown[]) => unknown;

const calls = vi.hoisted(() => vi.fn<Invocation>());

/** Invocations of the original applyArraySplice export during the probe. */
export const applyArraySpliceCalls = calls;

vi.mock(
  '../../../../settle/arrangeFieldNodeItems/utils/arraySlots/applyArraySplice',
  async (load) => {
    const original = await load<{ applyArraySplice: Invocation }>();
    return {
      ...original,
      applyArraySplice: calls.mockImplementation(original.applyArraySplice),
    };
  },
);
