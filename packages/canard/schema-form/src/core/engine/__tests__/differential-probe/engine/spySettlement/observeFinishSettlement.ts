import { vi } from 'vitest';

type Invocation = (
  context: { deriveRounds?: number; exceededBudget?: unknown },
  scratch: unknown,
  scalarWrite?: boolean,
) => void;

const calls = vi.hoisted(() => vi.fn<Invocation>());

/** Invocations of the original finishSettlement export during the probe. */
export const finishSettlementCalls = calls;

vi.mock(
  '../../../../settle/utils/settlement/finishSettlement',
  async (load) => {
    const original = await load<{ finishSettlement: Invocation }>();
    return {
      ...original,
      finishSettlement: calls.mockImplementation(original.finishSettlement),
    };
  },
);
