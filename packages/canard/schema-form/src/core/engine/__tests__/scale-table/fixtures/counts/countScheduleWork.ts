// Installed by Vitest before the scale table loads the solver.
import { isDeepStrictEqual } from 'node:util';
import { vi } from 'vitest';

import { measurement } from './counts';
import { observeRegisters } from './observeRegisters';

/** The layout registers and current binding evidence consumed by these counters. */
interface ObservedLayout {
  /** Gate registers owned by the layout. */
  decisions: Map<string, unknown>;
  /** Formula registers owned by the layout. */
  computed: Map<string, unknown>;
  /** Current canonical scalar bindings of the mounted form. */
  canonicalLeaves?: ReadonlyMap<string, unknown>;
}

/** Loop evidence the previous and current layouts handed to the scheduler. */
interface ObservedLoops {
  /** Certificates from the preceding layout. */
  previous: readonly ObservedLoop[];
  /** Certificates accumulated by this layout. */
  completed: readonly ObservedLoop[];
}

/** Certificate coordinates compared on the fixed scale-table forms. */
interface ObservedLoop {
  /** Ordered member and dependency coordinates. */
  topology: unknown;
  /** Canonical inputs consumed by the component. */
  inputs: unknown;
}

/** Projection topology traversed by a loop binding read. */
interface ObservedField {
  /** Public route list when no latent graph route list is present. */
  children: readonly ObservedField[];
  /** Candidate routes used by the bound graph. */
  equationChildren?: readonly ObservedField[];
}

vi.mock(
  '../../../../settle/solve/utils/graph/settleLayout',
  async (importOriginal) => {
    const actual = await importOriginal<{
      settleLayout: (
        state: ObservedLayout,
        budget: unknown,
        reverseIndependent: boolean,
        loops?: ObservedLoops,
      ) => unknown;
    }>();
    const settleLayout: typeof actual.settleLayout = (...args) => {
      const counts = measurement.current;
      if (!counts) return actual.settleLayout(...args);
      const [state, , , loops] = args;
      observeRegisters(state.decisions, counts);
      observeRegisters(state.computed, counts);
      const result = actual.settleLayout(...args);
      counts.liveCertificates = Math.max(
        counts.liveCertificates,
        (loops?.completed.length ?? 0) + (state.canonicalLeaves?.size ?? 0),
      );
      return result;
    };
    return { ...actual, settleLayout };
  },
);

vi.mock(
  '../../../../settle/solve/utils/graph/settleLayout/settleLoop',
  async (importOriginal) => {
    const actual = await importOriginal<{
      settleLoop: (
        state: unknown,
        root: unknown,
        members: unknown,
        topology: unknown,
        layout: unknown,
        trimmed: unknown,
        loops: ObservedLoops,
        budget: unknown,
      ) => { exhausted: boolean };
    }>();
    const settleLoop: typeof actual.settleLoop = (...args) => {
      const result = actual.settleLoop(...args);
      const counts = measurement.current;
      const loops = args[6];
      const completed = loops.completed.at(-1);
      if (
        counts &&
        !result.exhausted &&
        completed &&
        loops.previous.some(
          (entry) =>
            entry !== completed &&
            isDeepStrictEqual(entry.topology, completed.topology) &&
            isDeepStrictEqual(entry.inputs, completed.inputs),
        )
      )
        counts.unreachedRestarts++;
      return result;
    };
    return { ...actual, settleLoop };
  },
);

vi.mock(
  '../../../../settle/solve/utils/graph/settleLayout/settleLoop/readLoopFacts/readLoopBindings',
  async (importOriginal) => {
    const actual = await importOriginal<{
      readLoopBindings: (root: ObservedField, ...args: unknown[]) => unknown;
    }>();
    const readLoopBindings: typeof actual.readLoopBindings = (...args) => {
      const counts = measurement.current;
      if (counts) {
        const pending = [args[0]];
        for (const field of pending)
          pending.push(...(field.equationChildren ?? field.children));
        counts.loopBindingVisits += pending.length;
      }
      return actual.readLoopBindings(...args);
    };
    return { ...actual, readLoopBindings };
  },
);
