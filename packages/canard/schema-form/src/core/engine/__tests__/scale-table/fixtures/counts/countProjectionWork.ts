// Installed by Vitest before the scale table loads the solver.
import { vi } from 'vitest';

import { measurement } from './counts';

vi.mock(
  '../../../../settle/solve/utils/graph/settleComponent',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/graph/settleComponent')
      >();
    const settleComponent: typeof actual.settleComponent = (...args) => {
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
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/projection/projectField')
      >();
    const projectField: typeof actual.projectField = (...args) => {
      if (
        measurement.current &&
        measurement.isSettlingComponent &&
        args[2].length === 0
      )
        measurement.current.wholeRootReprojections++;
      return actual.projectField(...args);
    };
    return { ...actual, projectField };
  },
);

vi.mock(
  '../../../../settle/solve/utils/projection/assembleObject',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/projection/assembleObject')
      >();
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
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/projection/assembleArray')
      >();
    const assembleArray: typeof actual.assembleArray = (...args) => {
      const array = actual.assembleArray(...args);
      if (measurement.current)
        measurement.current.projectionKeysCopied += array.length;
      return array;
    };
    return { ...actual, assembleArray };
  },
);
