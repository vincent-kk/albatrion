// Loaded through vi.hoisted by the stage judges before the engine loads; each vi.mock wraps a
// commit, reaction or layout function and returns its actual result unchanged.
import { vi } from 'vitest';

import { stageProbe } from './stageProbe';

vi.mock(
  '../../../../settle/commit/utils/sources/shouldInstallEmptyArrayItem',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/commit/utils/sources/shouldInstallEmptyArrayItem')
      >();
    const shouldInstallEmptyArrayItem: typeof actual.shouldInstallEmptyArrayItem =
      (source, sources, fields) => {
        const isInstalled = actual.shouldInstallEmptyArrayItem(
          source,
          sources,
          fields,
        );
        if (isInstalled)
          stageProbe.emptyItems.push(`/${source.path.join('/')}`);
        return isInstalled;
      };
    return { ...actual, shouldInstallEmptyArrayItem };
  },
);

vi.mock(
  '../../../../settle/commit/utils/sources/retainDepartureContainers',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/commit/utils/sources/retainDepartureContainers')
      >();
    const retainDepartureContainers: typeof actual.retainDepartureContainers = (
      view,
      store,
      written,
      baseline,
    ) => {
      if (written.size > 0) stageProbe.departureWrites.push(written.size);
      actual.retainDepartureContainers(view, store, written, baseline);
    };
    return { ...actual, retainDepartureContainers };
  },
);

vi.mock('../../../../settle/react', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../../../settle/react')>();
  const selectDefault: typeof actual.selectDefault = (
    view,
    baseline,
    marks,
    load,
  ) => {
    const selected = actual.selectDefault(view, baseline, marks, load);
    if (selected) {
      let hasEntered = false;
      for (const instance of view.fields.keys())
        if (!baseline.fields.has(instance)) hasEntered = true;
      stageProbe.defaults.push({
        path: JSON.stringify(Reflect.get(Object(selected.target), 'path')),
        hasLoad: load !== undefined,
        hasEntered,
      });
    }
    return selected;
  };
  return { ...actual, selectDefault };
});

vi.mock(
  '../../../../settle/solve/utils/graph/settleLayout/registers/seedChangedReaders',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/graph/settleLayout/registers/seedChangedReaders')
      >();
    const seedChangedReaders: typeof actual.seedChangedReaders = (...args) => {
      const seeded = actual.seedChangedReaders(...args);
      stageProbe.seeds.push(seeded === undefined ? 'every' : seeded.size);
      return seeded;
    };
    return { ...actual, seedChangedReaders };
  },
);
