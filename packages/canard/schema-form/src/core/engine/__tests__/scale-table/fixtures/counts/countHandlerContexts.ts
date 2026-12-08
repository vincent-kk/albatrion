// Installed by Vitest in the test worker before the source fixture loads; the module mocks below
// count only while measureScenario has armed `measurement.current`.
import { vi } from 'vitest';

import { measurement } from './counts';

/**
 * Handler contexts built during measured operations, beside the handler and resolver calls that
 * consume them. The test that imports this module resets both before each measurement.
 */
export const handlerContextCounts = {
  /**
   * Objects that carry a full handler context for one occurrence: each call of
   * `readHandlerContext`, and each eager context the solved view hands to `collectAttachments`
   * (a `rootValue` on the reading's context). Compact contexts opened lazily through the
   * checkpoint view's proxy are not counted.
   */
  built: 0,
  /** Calls of an `injectTo` handler and of an exit resolver. */
  calls: 0,
};

vi.mock(
  '../../../../settle/utils/readings/readHandlerContext',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/utils/readings/readHandlerContext')
      >();
    const readHandlerContext: typeof actual.readHandlerContext = (
      view,
      instance,
    ) => {
      if (measurement.current) handlerContextCounts.built++;
      return actual.readHandlerContext(view, instance);
    };
    return { ...actual, readHandlerContext };
  },
);

vi.mock(
  '../../../../settle/solve/utils/view/collectAttachments',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/view/collectAttachments')
      >();
    const collectAttachments: typeof actual.collectAttachments = (
      field,
      reading,
      expressions,
    ) => {
      if (measurement.current && 'rootValue' in reading.context)
        handlerContextCounts.built++;
      return actual.collectAttachments(field, reading, expressions);
    };
    return { ...actual, collectAttachments };
  },
);

vi.mock(
  '../../../../settle/react/utils/injects/invokeInject',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/react/utils/injects/invokeInject')
      >();
    const invokeInject: typeof actual.invokeInject = (...args) => {
      if (measurement.current) handlerContextCounts.calls++;
      return actual.invokeInject(...args);
    };
    return { ...actual, invokeInject };
  },
);

vi.mock(
  '../../../../settle/commit/utils/controls/readDeparture',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/commit/utils/controls/readDeparture')
      >();
    const readDeparture: typeof actual.readDeparture = (
      input,
      field,
      evaluations,
    ) => {
      if (!measurement.current)
        return actual.readDeparture(input, field, evaluations);
      const run =
        input.runResolver ?? (<Result>(callback: () => Result) => callback());
      return actual.readDeparture(
        {
          ...input,
          runResolver: (callback) => {
            handlerContextCounts.calls++;
            return run(callback);
          },
        },
        field,
        evaluations,
      );
    };
    return { ...actual, readDeparture };
  },
);
