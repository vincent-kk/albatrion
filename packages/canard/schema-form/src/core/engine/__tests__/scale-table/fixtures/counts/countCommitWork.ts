// Installed by Vitest in the scale-table test worker before the source fixture loads.
import { vi } from 'vitest';

import { countMapVisits } from './countMapVisits';
import { measurement } from './counts';

vi.mock(
  '../../../../settle/commit/utils/sources/planStrategySources',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/commit/utils/sources/planStrategySources')
      >();
    const planStrategySources: typeof actual.planStrategySources = (input) => {
      const counts = measurement.current;
      if (!counts) return actual.planStrategySources(input);
      const visit = () => counts.commitRecordVisits++;
      const { solved, strategyOpenings } = input;
      return actual.planStrategySources({
        ...input,
        solved: { ...solved, fields: countMapVisits(solved.fields, visit) },
        strategyOpenings:
          strategyOpenings && countMapVisits(strategyOpenings, visit),
      });
    };
    return { ...actual, planStrategySources };
  },
);

vi.mock(
  '../../../../settle/commit/utils/sources/planSourceEdits',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/commit/utils/sources/planSourceEdits')
      >();
    const planSourceEdits: typeof actual.planSourceEdits = (
      input,
      evaluations,
    ) => {
      const counts = measurement.current;
      if (!counts) return actual.planSourceEdits(input, evaluations);
      const visit = () => counts.commitRecordVisits++;
      return actual.planSourceEdits(
        {
          ...input,
          sources: countMapVisits(input.sources, visit),
          baseline: {
            ...input.baseline,
            fields: countMapVisits(input.baseline.fields, visit),
          },
        },
        evaluations,
      );
    };
    return { ...actual, planSourceEdits };
  },
);

vi.mock(
  '../../../../settle/commit/utils/controls/evaluateInteraction',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/commit/utils/controls/evaluateInteraction')
      >();
    const evaluateInteraction: typeof actual.evaluateInteraction = (
      input,
      memory,
      evaluations,
    ) => {
      const counts = measurement.current;
      if (!counts)
        return actual.evaluateInteraction(input, memory, evaluations);
      const { solved } = input;
      // Every reset rule is visited. Each subsequent distinct memory key is checked with fields.has.
      counts.commitRecordVisits += solved.resetInteraction.length;
      const fields = new Proxy(solved.fields, {
        get(target, property) {
          if (property === 'has')
            return (key: Parameters<typeof target.has>[0]) => {
              counts.commitRecordVisits++;
              return target.has(key);
            };
          const method: unknown = Reflect.get(target, property, target);
          return typeof method === 'function' ? method.bind(target) : method;
        },
      });
      return actual.evaluateInteraction(
        { ...input, solved: { ...solved, fields } },
        memory,
        evaluations,
      );
    };
    return { ...actual, evaluateInteraction };
  },
);

vi.mock(
  '../../../../settle/commit/utils/state/closeSettlement',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/commit/utils/state/closeSettlement')
      >();
    const closeSettlement: typeof actual.closeSettlement = (
      state,
      changes,
      checkpoint,
    ) => {
      const counts = measurement.current;
      if (!counts || changes.kind !== 'solved')
        return actual.closeSettlement(state, changes, checkpoint);
      const visit = () => counts.commitRecordVisits++;
      const sources = countMapVisits(state.sources, visit);
      const observed = new Proxy(state, {
        get(target, property) {
          if (property === 'sources') return sources;
          if (property === 'baseline') {
            const { baseline } = target;
            return {
              ...baseline,
              fields: countMapVisits(baseline.fields, visit),
            };
          }
          return Reflect.get(target, property, target);
        },
      });
      return actual.closeSettlement(observed, changes, checkpoint);
    };
    return { ...actual, closeSettlement };
  },
);
