// Installed by Vitest before the scale table loads the solver.
import { vi } from 'vitest';

import { measurement } from './counts';

vi.mock(
  '../../../../settle/solve/utils/projection/assembleFieldProjection',
  async (importOriginal) => {
    const actual = await importOriginal<{
      assembleFieldProjection: (
        contributions: readonly unknown[],
        settings: { isRoot: boolean; shape: { kind: string } },
      ) => object;
    }>();
    const assembleFieldProjection: typeof actual.assembleFieldProjection = (
      contributions,
      settings,
    ) => {
      const version = actual.assembleFieldProjection(contributions, settings);
      const counts = measurement.current;
      if (!counts || !settings.isRoot || settings.shape.kind === 'value')
        return version;
      let observed = false;
      return new Proxy(version, {
        get(target, key, receiver) {
          if (!observed && (key === 'value' || key === 'output')) {
            observed = true;
            counts.observedRootVersions++;
          }
          return Reflect.get(target, key, receiver);
        },
      });
    };
    return { ...actual, assembleFieldProjection };
  },
);

vi.mock(
  '../../../../settle/solve/utils/graph/settleComponent',
  async (importOriginal) => {
    const actual = await importOriginal<{
      settleComponent: (...args: unknown[]) => unknown;
    }>();
    const settleComponent: typeof actual.settleComponent = (...args) => {
      if (measurement.current) measurement.current.componentsEvaluated++;
      measurement.isSettlingComponent = true;
      try {
        return actual.settleComponent(...args);
      } finally {
        measurement.isSettlingComponent = false;
      }
    };
    return { ...actual, settleComponent };
  },
);

vi.mock(
  '../../../../settle/solve/utils/projection/projectField',
  async (importOriginal) => {
    const actual = await importOriginal<{
      projectField: (
        state: { readonly isCollectingEquations?: true },
        template: unknown,
        path: readonly unknown[],
        ...remaining: unknown[]
      ) => unknown;
    }>();
    const projectField: typeof actual.projectField = (...args) => {
      if (measurement.current && args[2].length === 0) {
        measurement.current.projectedNodesVisited++;
        if (measurement.isSettlingComponent)
          measurement.current.wholeRootReprojections++;
      }
      const previous = measurement.isBindingInitialProjection;
      measurement.isBindingInitialProjection = args[0].isCollectingEquations;
      try {
        return actual.projectField(...args);
      } finally {
        measurement.isBindingInitialProjection = previous;
      }
    };
    return { ...actual, projectField };
  },
);

vi.mock(
  '../../../../settle/solve/utils/projection/assembleObject',
  async (importOriginal) => {
    const actual = await importOriginal<{
      assembleObject: (...args: unknown[]) => Readonly<Record<string, unknown>>;
    }>();
    const assembleObject: typeof actual.assembleObject = (...args) => {
      const object = actual.assembleObject(...args);
      if (measurement.current)
        measurement.current.projectionKeysCopied += Object.keys(object).length;
      return object;
    };
    return { ...actual, assembleObject };
  },
);

vi.mock(
  '../../../../settle/solve/utils/projection/assembleArray',
  async (importOriginal) => {
    const actual = await importOriginal<{
      assembleArray: (...args: unknown[]) => readonly unknown[];
    }>();
    const assembleArray: typeof actual.assembleArray = (...args) => {
      const array = actual.assembleArray(...args);
      if (measurement.current)
        measurement.current.projectionKeysCopied += array.length;
      return array;
    };
    return { ...actual, assembleArray };
  },
);

vi.mock(
  '../../../../settle/solve/utils/projection/repairProjection',
  async (importOriginal) => {
    const actual = await importOriginal<{
      repairProjection: (...args: unknown[]) => unknown;
    }>();
    const repairProjection: typeof actual.repairProjection = (...args) => {
      if (measurement.current) {
        measurement.current.projectionRepairs++;
        measurement.current.projectedNodesVisited++;
      }
      return actual.repairProjection(...args);
    };
    return { ...actual, repairProjection };
  },
);

vi.mock(
  '../../../../settle/solve/utils/projection/utils/readChildSuppliedValue',
  async (importOriginal) => {
    const actual = await importOriginal<{
      readChildSuppliedValue: (...args: unknown[]) => unknown;
    }>();
    const readChildSuppliedValue: typeof actual.readChildSuppliedValue = (
      ...args
    ) => {
      if (measurement.current) measurement.current.projectedNodesVisited++;
      return actual.readChildSuppliedValue(...args);
    };
    return { ...actual, readChildSuppliedValue };
  },
);
