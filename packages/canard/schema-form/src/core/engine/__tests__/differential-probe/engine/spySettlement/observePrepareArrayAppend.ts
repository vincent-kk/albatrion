import { vi } from 'vitest';

type Invocation = (...args: unknown[]) => unknown;

const calls = vi.hoisted(() => vi.fn<Invocation>());

/** Invocations of the original prepareArrayAppend export during the probe. */
export const prepareArrayAppendCalls = calls;

vi.mock(
  '../../../../settle/arrangeFieldNodeItems/utils/arraySlots/prepareArrayAppend',
  async (load) => {
    const original = await load<{ prepareArrayAppend: Invocation }>();
    return {
      ...original,
      prepareArrayAppend: calls.mockImplementation(original.prepareArrayAppend),
    };
  },
);
