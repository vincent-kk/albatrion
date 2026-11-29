import { vi } from 'vitest';

import { listFields } from '../../../../__tests__/step-reference/listFields';
import type { solveInputLayout } from '../../../../__tests__/step-reference/settleInput/solveInputLayout';
import type {
  Reading,
  State,
} from '../../../../__tests__/step-reference/types';
import type { writeSource } from '../../../../__tests__/step-reference/writeSource';
import type { FirstSolveFacts } from './firstSolveFacts';

type SolveLayout = typeof solveInputLayout;
type ReferenceWrite = typeof writeSource;

/** Receives the source tree before the very first Solve of each member settlement. */
type ObserveFirst = (state: State, facts: FirstSolveFacts) => void;

let observe: ObserveFirst | undefined;
let captured: WeakSet<object>;
let pending: WeakMap<
  Parameters<ReferenceWrite>[0],
  FirstSolveFacts['writes'][number][]
>;

vi.mock(
  '../../../../__tests__/step-reference/writeSource',
  async (importOriginal) => {
    const actual = await importOriginal<{ writeSource: ReferenceWrite }>();
    const record: ReferenceWrite = (sources, template, write, options) => {
      actual.writeSource(sources, template, write, options);
      if (!observe) return;
      const writes = pending.get(sources) ?? [];
      writes.push({ ...write, lineage: new Map(options.lineage) });
      pending.set(sources, writes);
    };
    return { ...actual, writeSource: record };
  },
);

vi.mock(
  '../../../../__tests__/step-reference/settleInput/solveInputLayout',
  async (importOriginal) => {
    const actual = await importOriginal<{ solveInputLayout: SolveLayout }>();
    const record: SolveLayout = (work, input) => {
      if (observe && !captured.has(input)) {
        captured.add(input);
        const fields = listFields(input.template, input.sources);
        const committed = new Map<string, Reading>();
        let nextInstance = Math.max(0, ...work.prior.keys()) + 1;
        for (const { path, slot } of fields) {
          nextInstance = Math.max(nextInstance, slot.id + 1, slot.instance + 1);
          const previous = work.prior.get(slot.instance);
          if (previous !== undefined) committed.set(path, previous);
        }
        const loadInitial = input.solveContext.loadInitial;
        observe(
          {
            sources: input.sources,
            nextInstance,
            memory: input.memory,
            committed,
            context: input.solveContext.context,
            loadSnapshot: loadInitial?.read(''),
            disableAutomaticWrites: input.automatic === 'off',
          },
          {
            whole: work.whole,
            writes: pending.get(input.sources) ?? [],
            loadInitial,
            lineage: work.lineage,
            counts: input.counts,
          },
        );
      }
      return actual.solveInputLayout(work, input);
    };
    return { ...actual, solveInputLayout: record };
  },
);

/**
 * Observe real caller writes and the beginning of Solve before any reference advance.
 * @param operation - Synchronous reference step or batch
 * @param onSolve - Read-only comparison run before the reference continues
 * @returns The unchanged reference result for generating the next caller state
 */
export const recordFirstReferenceSolves = <Result>(
  operation: () => Result,
  onSolve: ObserveFirst,
): Result => {
  if (observe) throw new Error('First Solve observers cannot nest');
  observe = onSolve;
  captured = new WeakSet();
  pending = new WeakMap();
  try {
    return operation();
  } finally {
    observe = undefined;
  }
};
