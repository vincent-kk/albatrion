import { vi } from 'vitest';

type Invocation = (...args: unknown[]) => unknown;

const calls = vi.hoisted(() => vi.fn<Invocation>());

/** Invocations of the original keepsHostKeys export during the probe. */
export const keepsHostKeysCalls = calls;

vi.mock('../../../../settle/utils/input/utils/keepsHostKeys', async (load) => {
  const original = await load<{ keepsHostKeys: Invocation }>();
  return {
    ...original,
    keepsHostKeys: calls.mockImplementation(original.keepsHostKeys),
  };
});
