import { vi } from 'vitest';

type Invocation = (...args: unknown[]) => unknown;

const calls = vi.hoisted(() => vi.fn<Invocation>());

/** Invocations of the original loadFixedFirstTree export during the probe. */
export const loadFixedFirstTreeCalls = calls;

vi.mock(
  '../../../../settle/loadFieldNodeAtMount/utils/staticFirst/loadFixedFirstTree',
  async (load) => {
    const original = await load<{ loadFixedFirstTree: Invocation }>();
    return {
      ...original,
      loadFixedFirstTree: calls.mockImplementation(original.loadFixedFirstTree),
    };
  },
);
