// Installed by Vitest before the scale table loads the solver.
import { isDeepStrictEqual } from 'node:util';
import { vi } from 'vitest';

import { measurement } from './counts';
import { observeRegisters } from './observeRegisters';

/** The layout's active views over row registers. */
interface ObservedPrefix {
  /** Gate registers owned by the layout. */
  decisions: Map<string, unknown>;
  /** Formula registers owned by the layout. */
  computed: Map<string, unknown>;
}

/** Relation coordinates consumed by the out-of-line scale observer. */
interface ObservedLayout {
  layoutRelation?: {
    current?: {
      componentOrder: readonly (number | readonly number[])[];
      readerRows: readonly number[];
      readerIds: readonly number[];
    };
  };
}

/** Row channel consumed when observing completed register certificates. */
interface ObservedRows {
  readRow(address: number): { formula?: { proof: number } } | undefined;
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

vi.mock(
  '../../../../settle/solve/utils/graph/settleLayout/registers/openRegisterPrefix',
  async (importOriginal) => {
    const actual = await importOriginal<{
      openRegisterPrefix: (...args: unknown[]) => ObservedPrefix;
    }>();
    const openRegisterPrefix: typeof actual.openRegisterPrefix = (...args) => {
      const prefix = actual.openRegisterPrefix(...args);
      const counts = measurement.current;
      if (counts) {
        observeRegisters(prefix.decisions, counts);
        observeRegisters(prefix.computed, counts);
      }
      return prefix;
    };
    return { ...actual, openRegisterPrefix };
  },
);

vi.mock(
  '../../../../settle/solve/utils/graph/settleLayout',
  async (importOriginal) => {
    const actual = await importOriginal<{
      settleLayout: (
        state: ObservedLayout,
        budget: unknown,
        reverse: boolean,
        loops?: ObservedLoops,
        rows?: ObservedRows,
        ...options: unknown[]
      ) => unknown;
    }>();
    const settleLayout: typeof actual.settleLayout = (...args) => {
      const counts = measurement.current;
      if (!counts) return actual.settleLayout(...args);
      const [state, , , loops, rows] = args;
      counts.discoveryLayouts++;
      const result = actual.settleLayout(...args);
      const graph = state.layoutRelation?.current;
      let certificates = 0;
      if (graph && rows)
        for (const component of graph.componentOrder) {
          const first = typeof component === 'number' ? component : component[0];
          const proof = rows.readRow(graph.readerRows[first])?.formula?.proof;
          if (proof && Math.abs(proof) === graph.readerIds[first] + 1) certificates++;
        }
      counts.liveCertificates = Math.max(
        counts.liveCertificates,
        loops?.completed.length ?? 0,
        certificates,
      );
      return result;
    };
    return { ...actual, settleLayout };
  },
);

vi.mock(
  '../../../../settle/solve/utils/graph/settleLayout/orderedLayoutComponents',
  async (importOriginal) => {
    const actual = await importOriginal<{
      orderedLayoutComponents: (
        graph: unknown,
        reverseIndependent: boolean,
      ) => Iterable<readonly number[]>;
    }>();
    const orderedLayoutComponents: typeof actual.orderedLayoutComponents = function* (...args) {
      const counts = measurement.current;
      for (const entry of actual.orderedLayoutComponents(...args)) {
        if (counts) counts.componentEntriesVisited++;
        yield entry;
      }
    };
    return { ...actual, orderedLayoutComponents };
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
      const counts = measurement.current;
      if (!counts) return actual.settleLoop(...args);
      const restarted = counts.componentsEvaluated;
      measurement.isMeasuringLoop = true;
      try {
        const result = actual.settleLoop(...args);
        if (!result.exhausted && counts.componentsEvaluated === restarted)
          counts.componentsSubstituted++;
        const loops = args[6];
        const completed = loops.completed.at(-1);
        if (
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
      } finally {
        measurement.isMeasuringLoop = false;
      }
    };
    return { ...actual, settleLoop };
  },
);

vi.mock(
  '../../../../settle/solve/utils/graph/settleLayout/registers/replayHeldComponent',
  async (importOriginal) => {
    const actual = await importOriginal<{
      replayHeldComponent: (...args: unknown[]) => unknown;
    }>();
    const replayHeldComponent: typeof actual.replayHeldComponent = (...args) => {
      const result = actual.replayHeldComponent(...args);
      if (result && measurement.current)
        measurement.current.componentsSubstituted++;
      return result;
    };
    return { ...actual, replayHeldComponent };
  },
);

vi.mock(
  '../../../../settle/solve/utils/graph/settleLayout/settleLoop/readLoopFacts/readLoopBindings/iterateLoopBindingFields',
  async (importOriginal) => {
    const actual = await importOriginal<{
      iterateLoopBindingFields: (...args: unknown[]) => IterableIterator<unknown>;
    }>();
    const iterateLoopBindingFields: typeof actual.iterateLoopBindingFields = function* (...args) {
      const counts = measurement.current;
      for (const field of actual.iterateLoopBindingFields(...args)) {
        if (counts) counts.loopBindingVisits++;
        yield field;
      }
    };
    return { ...actual, iterateLoopBindingFields };
  },
);
