import { vi } from 'vitest';

type Invocation = (
  source: { path: string },
  root: unknown,
  rule: { literal: unknown; schemaPath: string },
) => unknown;

const calls = vi.hoisted(() => vi.fn<Invocation>());

/** Invocations of the original evaluateInjectTo export during the probe. */
export const evaluateInjectToCalls = calls;

vi.mock(
  '../../../../derive/evaluateDeriveRound/utils/inject/evaluateInjectTo',
  async (load) => {
    const original = await load<{ evaluateInjectTo: Invocation }>();
    return {
      ...original,
      evaluateInjectTo: calls.mockImplementation(original.evaluateInjectTo),
    };
  },
);
