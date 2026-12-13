// Loaded by Vitest as a setup file of the unit and render projects when SCHEMA_FORM_FIELD_COUNT_LOG
// names a file (vite.config.ts). Every form a test mounts or solves is calculated by
// calculateSolution, or by the reference interpreter's step; the mocks below count the field
// readings of each result and append one JSON
// line per test file: the largest count of the file and of each test (setup outside a test is ""),
// and the tests whose Solve stopped at a budget.
import { appendFileSync } from 'node:fs';
import { afterAll, expect, vi } from 'vitest';

import type { SolveResult } from '../../settle/types/solve';

const LOG = process.env.SCHEMA_FORM_FIELD_COUNT_LOG;
if (!LOG) throw new Error('SCHEMA_FORM_FIELD_COUNT_LOG must name the log file');

/** Largest field count by test name, for the test file this setup runs in. */
const largest = vi.hoisted(() => new Map<string, number>());
/** Names of the tests of this file with a Solve that ended at a budget. */
const budgeted = vi.hoisted(() => new Set<string>());

vi.mock(
  '../../settle/solve/utils/graph/calculateSolution',
  async (importOriginal) => {
    const original =
      await importOriginal<
        typeof import('../../settle/solve/utils/graph/calculateSolution')
      >();
    return {
      calculateSolution: (
        ...args: Parameters<typeof original.calculateSolution>
      ): SolveResult => {
        const result = original.calculateSolution(...args);
        const readings =
          result.kind === 'solved' ? result.view : result.diagnostic;
        const test = expect.getState().currentTestName ?? '';
        largest.set(
          test,
          Math.max(largest.get(test) ?? 0, readings.fields.size),
        );
        if (result.kind === 'budget') budgeted.add(test);
        return result;
      },
    };
  },
);

/** The reference interpreter's forms pass through its step; its readings hold one entry per field. */
vi.mock('../step-reference/step', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('../step-reference/step')>();
  return {
    ...original,
    step: (...args: Parameters<typeof original.step>) => {
      const result = original.step(...args);
      const test = expect.getState().currentTestName ?? '';
      largest.set(test, Math.max(largest.get(test) ?? 0, result.readings.size));
      if (result.error) budgeted.add(test);
      return result;
    },
  };
});

afterAll(() => {
  appendFileSync(
    LOG,
    `${JSON.stringify({
      file: expect.getState().testPath ?? '',
      max: Math.max(0, ...largest.values()),
      tests: Object.fromEntries(largest),
      budget: [...budgeted],
    })}\n`,
  );
});
