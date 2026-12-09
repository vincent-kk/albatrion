import { afterAll, expect } from 'vitest';

import { compareStrategyHistory } from './compareStrategyHistory';
import ledger from './ledger.json';
import type {
  StrategyDifference,
  StrategyHistory,
  StrategyLedgerEntry,
} from './types';

/** Every unit ledger row belongs to one of these replay suites. */
const unitSuites = ['votes', 'transitions', 'operations'];

/**
 * Register a suite's exact-difference and observation-count assertions.
 * @param suite - Responsibility of the unit suite that runs these histories.
 * @param caseCount - Total number of exercised histories, including strict matches.
 * @returns A judge that compares one history and records the case it exercised.
 */
export function createStrategyJudge(
  suite: 'votes' | 'transitions' | 'operations',
  caseCount: number,
) {
  const unit: readonly StrategyLedgerEntry[] = ledger.unit;
  const records = unit.filter((row) => row.suite === suite);
  const exercised = new Set<string>();
  afterAll(() => {
    expect(unit.filter((row) => !unitSuites.includes(row.suite))).toEqual([]);
    expect(exercised.size, 'executed strategy histories').toBe(caseCount);
    expect(records.filter(({ form }) => !exercised.has(form))).toEqual([]);
    expect(
      records.filter(({ closingSlice }) => closingSlice === 'unassigned'),
    ).toEqual([]);
  });
  return (form: StrategyHistory) => {
    expect(exercised.has(form.name), 'unique strategy case identifier').toBe(
      false,
    );
    exercised.add(form.name);
    const observed = compareStrategyHistory(form);
    expect(observed.referenceCount, 'executed reference boundaries').toBe(
      form.boundaries,
    );
    const expected = records
      .filter((row) => row.form === form.name)
      .map(({ closingSlice: _, suite: _suite, ...row }) => row);
    expect(
      observed.differences.map(key).sort(),
      'STRICT_STRATEGY ' + JSON.stringify(observed.differences),
    ).toEqual(expected.map(key).sort());
    const isRefused = expected.some(
      ({ operation }) => operation === 'construction',
    );
    expect(observed.comparedCount, 'executed comparisons').toBe(
      isRefused ? 1 : form.boundaries,
    );
  };
}

/** Identify a difference by its coordinate and both complete readings. */
function key({
  form,
  operation,
  path,
  channel,
  engine,
  reference,
}: StrategyDifference) {
  return JSON.stringify([form, operation, path, channel, engine, reference]);
}
