// Vitest loads this recorder when SCHEMA_FORM_FIELD_COUNT_LOG names a log file.
import { appendFileSync } from 'node:fs';
import { afterAll, expect, vi } from 'vitest';

import { ARRAY, OBJECT, VIRTUAL } from '../../processes/calculate/structures/graph/constants/occurrenceKinds';
import { BudgetError } from '../../processes/calculate/processes/settle/utils/errors/BudgetError';

const log = process.env.SCHEMA_FORM_FIELD_COUNT_LOG;
if (!log) throw new Error('SCHEMA_FORM_FIELD_COUNT_LOG must name the log file');

const largest = vi.hoisted(() => new Map<string, number>());
const budgeted = vi.hoisted(() => new Set<string>());

vi.mock('../../processes/calculate/processes/settle/wave/utils/settleWaves', async (original) => {
  const actual = await original<typeof import('../../processes/calculate/processes/settle/wave/utils/settleWaves')>();
  return {
    settleWaves: (...args: Parameters<typeof actual.settleWaves>) => {
      const [state] = args;
      const test = expect.getState().currentTestName ?? '';
      try {
        return actual.settleWaves(...args);
      } catch (error) {
        if (error instanceof BudgetError) budgeted.add(test);
        throw error;
      } finally {
        let count = 0;
        for (let id = 0; id < state.kind.length; id++) {
          const kind = state.kind[id];
          if (state.live[id] && ((kind >= OBJECT && kind <= ARRAY) || kind === VIRTUAL))
            count++;
        }
        largest.set(test, Math.max(largest.get(test) ?? 0, count));
      }
    },
  };
});

vi.mock('../step-reference/step', async (original) => {
  const actual = await original<typeof import('../step-reference/step')>();
  return {
    ...actual,
    step: (...args: Parameters<typeof actual.step>) => {
      const result = actual.step(...args);
      const test = expect.getState().currentTestName ?? '';
      largest.set(test, Math.max(largest.get(test) ?? 0, result.readings.size));
      if (result.error) budgeted.add(test);
      return result;
    },
  };
});

afterAll(() => {
  appendFileSync(log, JSON.stringify({
    file: expect.getState().testPath ?? '',
    max: Math.max(0, ...largest.values()),
    tests: Object.fromEntries(largest),
    budget: [...budgeted],
  }) + '\n');
});
