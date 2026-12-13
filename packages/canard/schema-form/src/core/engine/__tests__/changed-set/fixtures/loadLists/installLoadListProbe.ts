// Installed by Vitest before the load-list scenes load the engine; each vi.mock wraps a product
// module and returns its actual result, with the two lists replaced by recording copies of the
// same entries (same keys, same value objects), so no product file is edited.
import { vi } from 'vitest';

import { loadListProbe, RecordingMap, readCallers } from './loadListProbe';

vi.mock(
  '../../../../settle/solve/utils/view/mergeLoadTypes',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/view/mergeLoadTypes')
      >();
    const mergeLoadTypes: typeof actual.mergeLoadTypes = (...args) => {
      const writes = new WeakMap<object, number>();
      const set = Map.prototype.set;
      Map.prototype.set = function (this: Map<unknown, unknown>, key, value) {
        writes.set(this, (writes.get(this) ?? 0) + 1);
        return set.call(this, key, value);
      };
      let lists: ReturnType<typeof actual.mergeLoadTypes>;
      try {
        lists = actual.mergeLoadTypes(...args);
      } finally {
        Map.prototype.set = set;
      }
      loadListProbe.onWrites?.({
        loadTypes: writes.get(lists.loadTypes) ?? 0,
        loadStrategies: lists.loadStrategies ? (writes.get(lists.loadStrategies) ?? 0) : 0,
      });
      return {
        loadTypes: new RecordingMap(lists.loadTypes, 'loadTypes'),
        loadStrategies:
          lists.loadStrategies && new RecordingMap(lists.loadStrategies, 'loadStrategies'),
      };
    };
    return { ...actual, mergeLoadTypes };
  },
);

vi.mock(
  '../../../../settle/utils/loadProtection/createProtectionTypeReader',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/utils/loadProtection/createProtectionTypeReader')
      >();
    const createProtectionTypeReader: typeof actual.createProtectionTypeReader = (
      types,
      strategies,
    ) => {
      const callers = readCallers();
      for (const [list, value] of [['loadTypes', types], ['loadStrategies', strategies]] as const)
        if (value instanceof RecordingMap)
          loadListProbe.onRead?.({ list, operation: 'handed to createProtectionTypeReader', ...callers });
      return actual.createProtectionTypeReader(types, strategies);
    };
    return { ...actual, createProtectionTypeReader };
  },
);

// The view's two members become accessors over the same values, so a presence test or a copy of
// the member is recorded with its caller.
vi.mock(
  '../../../../settle/solve/utils/view/createSolvedView',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/view/createSolvedView')
      >();
    const createSolvedView: typeof actual.createSolvedView = (...args) => {
      const view = actual.createSolvedView(...args);
      for (const list of ['loadTypes', 'loadStrategies'] as const) {
        if (!Object.prototype.hasOwnProperty.call(view, list)) continue;
        const value: unknown = Reflect.get(view, list);
        Object.defineProperty(view, list, {
          enumerable: true,
          configurable: true,
          get: () => {
            loadListProbe.onRead?.({ list, operation: 'view member', ...readCallers() });
            return value;
          },
        });
      }
      return view;
    };
    return { ...actual, createSolvedView };
  },
);
