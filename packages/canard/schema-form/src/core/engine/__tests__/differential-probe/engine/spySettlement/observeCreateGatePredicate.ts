import { vi } from 'vitest';

import type { BlueprintGate } from '../../../../blueprint';

type Invocation = (
  runtime: unknown,
  occurrence: { gate: BlueprintGate },
  reads: readonly string[],
) => { evaluate(input: unknown): boolean | undefined };

const calls = vi.hoisted(() => vi.fn<Invocation>());

/** Invocations of the original createGatePredicate export during the probe. */
export const createGatePredicateCalls = calls;

vi.mock(
  '../../../../settle/utils/gates/predicates/createGatePredicate',
  async (load) => {
    const original = await load<{ createGatePredicate: Invocation }>();
    return {
      ...original,
      createGatePredicate: calls.mockImplementation(
        original.createGatePredicate,
      ),
    };
  },
);
