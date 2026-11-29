import { vi } from 'vitest';

type Invocation = (...args: unknown[]) => unknown;

const calls = vi.hoisted(() => vi.fn<Invocation>());

/** Invocations of the original selectLiteralTableChildren export during the probe. */
export const selectLiteralTableChildrenCalls = calls;

vi.mock(
  '../../../../settle/utils/compute/childSelection/gateSelection/selectLiteralTableChildren',
  async (load) => {
    const original = await load<{ selectLiteralTableChildren: Invocation }>();
    return {
      ...original,
      selectLiteralTableChildren: calls.mockImplementation(
        original.selectLiteralTableChildren,
      ),
    };
  },
);
