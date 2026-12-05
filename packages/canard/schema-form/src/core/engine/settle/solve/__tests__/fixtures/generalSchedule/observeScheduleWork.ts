// Installed by Vitest before the schedule corpus loads the engine.
import { expect, vi } from 'vitest';

import { scheduleObservation } from './scheduleObservation';

vi.mock('../../../utils/graph/settleLayout/ComponentQueue', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../utils/graph/settleLayout/ComponentQueue')>();
  class ObservedComponentQueue extends actual.ComponentQueue {
    override take(): ReturnType<typeof actual.ComponentQueue.prototype.take> {
      const component = super.take();
      if (component) scheduleObservation.work.entries++;
      return component;
    }
  }
  return { ...actual, ComponentQueue: ObservedComponentQueue };
});

vi.mock('../../../utils/projection/projectField', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../../utils/projection/projectField')>();
  const projectField: typeof actual.projectField = (...args) => {
    if (args[2].length === 0) scheduleObservation.work.projectedNodes++;
    return actual.projectField(...args);
  };
  return { ...actual, projectField };
});

vi.mock('../../../utils/projection/repairProjection', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../../utils/projection/repairProjection')>();
  const repairProjection: typeof actual.repairProjection = (...args) => {
    scheduleObservation.work.projectedNodes++;
    return actual.repairProjection(...args);
  };
  return { ...actual, repairProjection };
});

vi.mock(
  '../../../utils/projection/utils/readChildSuppliedValue',
  async (importOriginal) => {
    const actual = await importOriginal<
      typeof import('../../../utils/projection/utils/readChildSuppliedValue')
    >();
    const readChildSuppliedValue: typeof actual.readChildSuppliedValue = (...args) => {
      scheduleObservation.work.projectedNodes++;
      return actual.readChildSuppliedValue(...args);
    };
    return { ...actual, readChildSuppliedValue };
  },
);

vi.mock('../../../utils/graph/settleLayout/settleLoop', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../../utils/graph/settleLayout/settleLoop')>();
  const settleLoop: typeof actual.settleLoop = (...args) => {
    const work = scheduleObservation.work;
    const restarted = work.restarted;
    work.isMeasuringLoop = true;
    try {
      const result = actual.settleLoop(...args);
      if (!result.exhausted && work.restarted === restarted) work.substituted++;
      return result;
    } finally {
      work.isMeasuringLoop = false;
    }
  };
  return { ...actual, settleLoop };
});

vi.mock(
  '../../../utils/graph/settleLayout/registers/replayHeldComponent',
  async (importOriginal) => {
    const actual = await importOriginal<
      typeof import('../../../utils/graph/settleLayout/registers/replayHeldComponent')
    >();
    const replayHeldComponent: typeof actual.replayHeldComponent = (...args) => {
      const result = actual.replayHeldComponent(...args);
      const work = scheduleObservation.work;
      if (result) work.substituted++;
      return result;
    };
    return { ...actual, replayHeldComponent };
  },
);

vi.mock(
  '../../../utils/projection/prepareFieldProjection/readCheckpointSource',
  async (importOriginal) => {
    const actual = await importOriginal<
      typeof import('../../../utils/projection/prepareFieldProjection/readCheckpointSource')
    >();
    const readCheckpointSource: typeof actual.readCheckpointSource = (...args) => {
      const source = actual.readCheckpointSource(...args);
      if (source) scheduleObservation.work.sourceBindingsSubstituted++;
      return source;
    };
    return { ...actual, readCheckpointSource };
  },
);

vi.mock(
  '../../../utils/graph/settleLayout/resolveLayoutGraph',
  async (importOriginal) => {
    const actual = await importOriginal<
      typeof import('../../../utils/graph/settleLayout/resolveLayoutGraph')
    >();
    const resolveLayoutGraph: typeof actual.resolveLayoutGraph = (...args) => {
      const previous = args[2].current;
      const result = actual.resolveLayoutGraph(...args);
      if (result === previous) scheduleObservation.work.relationsSubstituted++;
      scheduleObservation.components.push([result.components, result.reverseComponents]);
      const readers: number[][] = result.edges.map(() => []);
      for (const [reader, writers] of result.edges.entries())
        for (const writer of writers) readers[writer].push(reader);
      expect(result.readers).toEqual(readers);
      return result;
    };
    return { ...actual, resolveLayoutGraph };
  },
);
