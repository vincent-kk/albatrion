// Installed by Vitest before the scale table loads the solver.
import { vi } from 'vitest';

import { sameModelValue } from '../../../../settle/utils/readings/sameModelValue';
import { measurement } from './counts';
import { observeRegisters } from './observeRegisters';

vi.mock(
  '../../../../settle/solve/utils/graph/settleLayout',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/graph/settleLayout')
      >();
    const settleLayout: typeof actual.settleLayout = (...args) => {
      const counts = measurement.current;
      if (!counts) return actual.settleLayout(...args);
      const [state, , , loops] = args;
      observeRegisters(state.decisions, counts);
      observeRegisters(state.computed, counts);
      const result = actual.settleLayout(...args);
      if (loops)
        counts.liveCertificates = Math.max(
          counts.liveCertificates,
          loops.completed.length,
        );
      return result;
    };
    return { ...actual, settleLayout };
  },
);

vi.mock(
  '../../../../settle/solve/utils/graph/settleLayout/settleLoop',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/graph/settleLayout/settleLoop')
      >();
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
            sameModelValue(entry.topology, completed.topology, true) &&
            sameModelValue(entry.inputs, completed.inputs, true),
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
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/graph/settleLayout/settleLoop/readLoopFacts/readLoopBindings')
      >();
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
