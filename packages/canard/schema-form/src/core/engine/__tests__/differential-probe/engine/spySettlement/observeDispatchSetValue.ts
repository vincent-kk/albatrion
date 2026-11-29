import { vi } from 'vitest';

type Invocation = (
  node: { behavior: { type: string } },
  ...args: unknown[]
) => unknown;

const calls = vi.hoisted(() => vi.fn<Invocation>());

/** Invocations of the original dispatchSetValue export during the probe. */
export const dispatchSetValueCalls = calls;

vi.mock('../../../../write/utils/entry/dispatchSetValue', async (load) => {
  const original = await load<{ dispatchSetValue: Invocation }>();
  return {
    ...original,
    dispatchSetValue: calls.mockImplementation(original.dispatchSetValue),
  };
});
