import { vi } from 'vitest';

type Invocation = (...args: unknown[]) => unknown;

const calls = vi.hoisted(() => vi.fn<Invocation>());

/** Invocations of the original loadStaticFirstTree export during the probe. */
export const loadStaticFirstTreeCalls = calls;

vi.mock(
  '../../../../settle/loadFieldNodeAtMount/utils/staticFirst/loadStaticFirstTree',
  async (load) => {
    const original = await load<{ loadStaticFirstTree: Invocation }>();
    return {
      ...original,
      loadStaticFirstTree: calls.mockImplementation(
        original.loadStaticFirstTree,
      ),
    };
  },
);
