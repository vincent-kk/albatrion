// Installed by Vitest before judge W loads the engine; each vi.mock wraps a product module and
// returns its actual result unchanged, so no product file is edited.
import { vi } from 'vitest';

import { collectSolvedView as collectFrozenView } from './frozen/core/engine/settle/solve/utils/view/collectSolvedView';
import {
  fullWalkProbe,
  readJournalSizes,
  type TakenFrame,
  type ViewCall,
} from './fullWalkProbe';

vi.mock(
  '../../../../settle/solve/utils/graph/settleEquations',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/graph/settleEquations')
      >();
    const settleEquations: typeof actual.settleEquations = (
      input,
      reverseIndependent,
      journal,
    ) => {
      fullWalkProbe.journal = journal;
      return actual.settleEquations(input, reverseIndependent, journal);
    };
    return { ...actual, settleEquations };
  },
);

vi.mock(
  '../../../../settle/solve/utils/view/takeProjectedReading',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/view/takeProjectedReading')
      >();
    const takeProjectedReading: typeof actual.takeProjectedReading = (
      pending,
    ) => {
      const frame = actual.takeProjectedReading(pending);
      if (frame) fullWalkProbe.frames?.push(readTakenFrame(frame));
      return frame;
    };
    return { ...actual, takeProjectedReading };
  },
);

vi.mock(
  '../../../../settle/solve/utils/view/collectSolvedView',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/view/collectSolvedView')
      >();
    const collectSolvedView: typeof actual.collectSolvedView = (
      input,
      solution,
    ) => {
      const journal = fullWalkProbe.journal;
      const call: ViewCall = {
        input,
        solution,
        journal,
        journalAtStart: readJournalSizes(journal),
        frames: [],
      };
      fullWalkProbe.onViewStart?.(call);
      fullWalkProbe.frames = call.frames;
      try {
        call.product = actual.collectSolvedView(input, solution);
      } finally {
        fullWalkProbe.frames = undefined;
      }
      call.journalAtProductEnd = readJournalSizes(journal);
      if (fullWalkProbe.runsFrozenWalk !== false) {
        call.frozen = collectFrozenView(input, solution, fullWalkProbe.mutation);
        call.journalAtFrozenEnd = readJournalSizes(journal);
      }
      fullWalkProbe.onView?.(call);
      return call.product;
    };
    return { ...actual, collectSolvedView };
  },
);

/** Read the facts of one product frame without keeping the frame. */
function readTakenFrame(frame: unknown): TakenFrame {
  const field: unknown = Reflect.get(Object(frame), 'field');
  const parent: unknown = Reflect.get(Object(frame), 'parent');
  const parentInstance: unknown =
    parent === undefined ? undefined : Reflect.get(Object(parent), 'instance');
  return {
    pointer: String(Reflect.get(Object(field), 'pointer')),
    isLive: Reflect.get(Object(field), 'isLive') === true,
    canAllocate: Reflect.get(Object(frame), 'canAllocate') === true,
    isOverwritten: Reflect.get(Object(frame), 'isOverwritten') === true,
    parent: typeof parentInstance === 'number' ? parentInstance : undefined,
  };
}
