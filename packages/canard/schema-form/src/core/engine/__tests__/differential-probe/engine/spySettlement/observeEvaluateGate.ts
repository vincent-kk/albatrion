import { vi } from 'vitest';

import type { BlueprintGate } from '../../../../blueprint';

type Invocation = (
  gate: BlueprintGate,
  context: { kind?: unknown },
  owner: unknown,
  name?: string,
  reference?: boolean,
) => boolean;

const calls = vi.hoisted(() => vi.fn<Invocation>());

/** Invocations of the original evaluateGate export during the probe. */
export const evaluateGateCalls = calls;

vi.mock('../../../../settle/utils/gates/evaluateGate', async (load) => {
  const original = await load<{ evaluateGate: Invocation }>();
  return {
    ...original,
    evaluateGate: calls.mockImplementation(original.evaluateGate),
  };
});
