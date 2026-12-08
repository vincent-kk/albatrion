// Installed by Vitest before judge W loads the engine; each vi.mock wraps a product module and
// returns its actual result unchanged, so no product file is edited.
import { vi } from 'vitest';

import { layoutDrafts } from '../../../../settle/solve/utils/view/layoutDrafts';
import { readFrozenSolution } from '../../../../settle/solve/__tests__/fixtures/readFrozenEquations';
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
      if (frame && fullWalkProbe.frames) fullWalkProbe.frames.push(readTakenFrame(frame));
      return frame;
    };
    return { ...actual, takeProjectedReading };
  },
);

// A late reader may create fields after the walk; the growth of the journal inside it is recorded.
vi.mock(
  '../../../../settle/solve/utils/view/captureDefaultProjection',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/view/captureDefaultProjection')
      >();
    const captureDefaultProjection: typeof actual.captureDefaultProjection = (
      ...args
    ) => measureGrowth('captureDefaultProjection', () => actual.captureDefaultProjection(...args));
    return { ...actual, captureDefaultProjection };
  },
);

vi.mock(
  '../../../../settle/solve/utils/view/collectEquationEvaluations',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/view/collectEquationEvaluations')
      >();
    const collectEquationEvaluations: typeof actual.collectEquationEvaluations = (
      ...args
    ) => measureGrowth('collectEquationEvaluations', () => actual.collectEquationEvaluations(...args));
    return { ...actual, collectEquationEvaluations };
  },
);

vi.mock(
  '../../../../settle/solve/utils/projection/findProjectedField',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/projection/findProjectedField')
      >();
    const findProjectedField: typeof actual.findProjectedField = (...args) =>
      measureGrowth('findProjectedField', () => actual.findProjectedField(...args));
    return { ...actual, findProjectedField };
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
      fullWalkProbe.bindings = layoutDrafts.get(solution)?.rows.bindings;
      try {
        call.product = actual.collectSolvedView(input, solution);
      } finally {
        fullWalkProbe.frames = undefined;
        fullWalkProbe.bindings = undefined;
      }
      call.journalAtProductEnd = readJournalSizes(journal);
      if (fullWalkProbe.runsFrozenWalk !== false) {
        call.frozenSolution = readFrozenSolution(solution);
        call.frozen = collectFrozenView(input, call.frozenSolution, fullWalkProbe.mutation);
        call.journalAtFrozenEnd = readJournalSizes(journal);
      }
      fullWalkProbe.onView?.(call);
      return call.product;
    };
    return { ...actual, collectSolvedView };
  },
);

/** Run a late reader and add the journal's computed growth inside it to the probe's record. */
function measureGrowth<Result>(name: string, read: () => Result): Result {
  const before = fullWalkProbe.journal?.computed.size ?? 0;
  try {
    return read();
  } finally {
    const growth = (fullWalkProbe.journal?.computed.size ?? 0) - before;
    if (fullWalkProbe.lateGrowth && growth > 0)
      fullWalkProbe.lateGrowth.set(name, (fullWalkProbe.lateGrowth.get(name) ?? 0) + growth);
  }
}

/** Read the facts of one product frame without keeping the frame. */
function readTakenFrame(frame: unknown): TakenFrame {
  const field: unknown = Reflect.get(Object(frame), 'field');
  const parent: unknown = Reflect.get(Object(frame), 'parent');
  const parentInstance: unknown =
    parent === undefined ? undefined : Reflect.get(Object(parent), 'instance');
  const slot = String(Reflect.get(Object(Reflect.get(Object(field), 'source')), 'slot'));
  return {
    slot,
    bindingAtTake: fullWalkProbe.bindings?.get(slot),
    pointer: String(Reflect.get(Object(field), 'pointer')),
    isLive: Reflect.get(Object(field), 'isLive') === true,
    canAllocate: Reflect.get(Object(frame), 'canAllocate') === true,
    isOverwritten: Reflect.get(Object(frame), 'isOverwritten') === true,
    parent: typeof parentInstance === 'number' ? parentInstance : undefined,
  };
}
