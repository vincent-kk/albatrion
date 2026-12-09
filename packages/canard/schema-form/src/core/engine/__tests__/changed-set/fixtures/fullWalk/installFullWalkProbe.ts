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
      if (frame && fullWalkProbe.frames)
        fullWalkProbe.frames.push(readTakenFrame(frame, fullWalkProbe.frames.length));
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
      fullWalkProbe.parents = new WeakMap();
      fullWalkProbe.bindings = layoutDrafts.get(solution)?.rows.bindings;
      try {
        call.product = actual.collectSolvedView(input, solution);
      } finally {
        fullWalkProbe.frames = undefined;
        fullWalkProbe.parents = undefined;
        fullWalkProbe.pushing = undefined;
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

/**
 * Read the facts of one product frame without keeping the frame. The children of the preceding
 * frame that pushes any are indexed here, after the walk itself read them, so that the probe never
 * reads a lazy member before the walk does.
 * @param frame - The frame `takeProjectedReading` handed out
 * @param index - Position the frame takes in the running walk's frames
 * @returns The frame's facts
 */
function readTakenFrame(frame: unknown, index: number): TakenFrame {
  const field: object = Object(Reflect.get(Object(frame), 'field'));
  const parents = fullWalkProbe.parents;
  const pushing = fullWalkProbe.pushing;
  if (parents && pushing) {
    const children: unknown = Reflect.get(pushing.field, 'children');
    if (Array.isArray(children))
      for (const child of children) parents.set(Object(child), pushing.index);
  }
  const parent: unknown = Reflect.get(Object(frame), 'parent');
  const parentInstance: unknown =
    parent === undefined ? undefined : Reflect.get(Object(parent), 'instance');
  const source: object = Object(Reflect.get(field, 'source'));
  const slot = String(Reflect.get(source, 'slot'));
  const sourceInstance: unknown = Reflect.get(source, 'instance');
  const taken: TakenFrame = {
    slot,
    bindingAtTake: fullWalkProbe.bindings?.get(slot),
    pointer: String(Reflect.get(field, 'pointer')),
    isLive: Reflect.get(field, 'isLive') === true,
    canAllocate: Reflect.get(Object(frame), 'canAllocate') === true,
    isOverwritten: Reflect.get(Object(frame), 'isOverwritten') === true,
    parent: typeof parentInstance === 'number' ? parentInstance : undefined,
    sourceInstance: typeof sourceInstance === 'number' ? sourceInstance : undefined,
    isDormantLayout: Reflect.get(field, 'isDormantLayout') === true,
    parentIndex: parents?.get(field),
  };
  // The walk skips a not live field with no lifetime that may not allocate; it pushes no children.
  const isSkipped = taken.sourceInstance === undefined && taken.bindingAtTake === undefined &&
    !taken.isLive && (!taken.canAllocate || taken.isDormantLayout);
  fullWalkProbe.pushing = isSkipped ? undefined : { field, index };
  return taken;
}
