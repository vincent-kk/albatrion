import { vi } from 'vitest';

type Invocation = (...args: unknown[]) => unknown;

const calls = vi.hoisted(() => vi.fn<Invocation>());

/** Invocations of the original prepareSourcePruner export during the probe. */
export const prepareSourcePrunerCalls = calls;

vi.mock('../../../../settle/utils/slots/prepareSourcePruner', async (load) => {
  const original = await load<{ prepareSourcePruner: Invocation }>();
  return {
    ...original,
    prepareSourcePruner: calls.mockImplementation(original.prepareSourcePruner),
  };
});
