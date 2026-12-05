import { vi } from 'vitest';

import type { initialSources } from '../../../../__tests__/step-reference/initialSources';
import { listFields } from '../../../../__tests__/step-reference/listFields';
import type { solveInputLayout } from '../../../../__tests__/step-reference/settleInput/solveInputLayout';
import type {
  Reading,
  State,
} from '../../../../__tests__/step-reference/types';
import type { writeSource } from '../../../../__tests__/step-reference/writeSource';
import type { FirstSolveFacts, InitialDefaultFact } from './firstSolveFacts';

type InitialSources = typeof initialSources;
type SolveLayout = typeof solveInputLayout;
type ReferenceWrite = typeof writeSource;

/** Receives the source tree before the very first Solve of each member settlement. */
type ObserveFirst = (state: State, facts: FirstSolveFacts) => void;

let observe: ObserveFirst | undefined;
let observeInherited: ObserveFirst | undefined;
let observeLater: ObserveFirst | undefined;
let applyingDerived = false;
const initialDefaults = new WeakMap<object, InitialDefaultFact[]>();
let captured: WeakSet<object>;
let pending: WeakMap<
  Parameters<ReferenceWrite>[0],
  FirstSolveFacts['writes'][number][]
>;

vi.mock(
  '../../../../__tests__/step-reference/initialSources',
  async (original) => {
    const actual = await original<{ initialSources: InitialSources }>();
    const record: InitialSources = (...args) => {
      const load = actual.initialSources(...args);
      if (!observeLater) return load;
      const defaults: InitialDefaultFact[] = [];
      const tracked: ReturnType<InitialSources> = {
        ...load,
        forReadings(readings) {
          const policy = load.forReadings(readings);
          return {
            ...policy,
            recordDefault(path, value) {
              policy.recordDefault(path, value);
              if (value !== undefined) defaults.push({ path, value, readings });
            },
          };
        },
      };
      initialDefaults.set(tracked, defaults);
      return tracked;
    };
    return { ...actual, initialSources: record };
  },
);

vi.mock(
  '../../../../__tests__/step-reference/writeSource',
  async (importOriginal) => {
    const actual = await importOriginal<{ writeSource: ReferenceWrite }>();
    const record: ReferenceWrite = (sources, template, write, options) => {
      actual.writeSource(sources, template, write, options);
      if (!observe || applyingDerived) return;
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
      if (!observe) return actual.solveInputLayout(work, input);
      const first = !captured.has(input);
      const listener = first
        ? observe
        : (observeLater ?? (work.lineage.size ? observeInherited : undefined));
      captured.add(input);
      if (listener) {
        const fields = listFields(input.template, input.sources);
        const committed = new Map<string, Reading>();
        let nextInstance = Math.max(0, ...work.prior.keys()) + 1;
        for (const { path, slot } of fields) {
          nextInstance = Math.max(nextInstance, slot.id + 1, slot.instance + 1);
          const previous = work.prior.get(slot.instance);
          if (previous !== undefined) committed.set(path, previous);
        }
        const loadInitial = input.solveContext.loadInitial;
        listener(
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
            template: input.template,
            whole: work.whole,
            writes: pending.get(input.sources) ?? [],
            supplied: work.supplied,
            callerSupplied: work.callerSupplied,
            loadInitial,
            initialDefaults: loadInitial && initialDefaults.get(loadInitial),
            lineage: work.lineage,
            counts: input.counts,
          },
        );
      }
      pending.delete(input.sources);
      applyingDerived = true;
      try {
        return actual.solveInputLayout(work, input);
      } finally {
        applyingDerived = false;
      }
    };
    return { ...actual, solveInputLayout: record };
  },
);

/**
 * Observe real caller writes and the beginning of Solve before any reference advance.
 * @param operation - Synchronous reference step or batch
 * @param onSolve - Read-only comparison run before the reference continues
 * @param onInherited - Optional comparison after a reaction write carrying lineage
 * @param onLater - Optional observer for every later Solve checkpoint
 * @returns The unchanged reference result for generating the next caller state
 */
export const recordFirstReferenceSolves = <Result>(
  operation: () => Result,
  onSolve: ObserveFirst,
  onInherited?: ObserveFirst,
  onLater?: ObserveFirst,
): Result => {
  if (observe) throw new Error('First Solve observers cannot nest');
  observe = onSolve;
  observeInherited = onInherited;
  observeLater = onLater;
  captured = new WeakSet();
  pending = new WeakMap();
  try {
    return operation();
  } finally {
    observe = undefined;
    observeInherited = undefined;
    observeLater = undefined;
  }
};
