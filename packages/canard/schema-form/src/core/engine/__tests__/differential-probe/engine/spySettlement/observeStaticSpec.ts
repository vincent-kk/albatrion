import { vi } from 'vitest';

type Invocation = (...args: unknown[]) => unknown;

const calls = vi.hoisted(() => vi.fn<Invocation>());

/** Invocations of the original staticSpec export during the probe. */
export const staticSpecCalls = calls;

vi.mock('../../../../settle/utils/input/staticSpec', async (load) => {
  const original = await load<{ staticSpec: Invocation }>();
  return {
    ...original,
    staticSpec: calls.mockImplementation(original.staticSpec),
  };
});
