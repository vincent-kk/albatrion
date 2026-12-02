import { afterAll, expect } from 'vitest';

import { compareStrategyHistory } from './compareStrategyHistory';
import ledger from './ledger.json';
import type {
  StrategyDifference,
  StrategyHistory,
  StrategyLedgerEntry,
  StrategyMode,
} from './types';

/** Literal unit observations accepted by the strategy migration gates. */
const ledgers: Readonly<
  Record<
    StrategyMode,
    {
      unit: readonly StrategyLedgerEntry[];
      render: readonly StrategyLedgerEntry[];
    }
  >
> = ledger;
/** Slices that can close an internal comparison before public activation. */
const selectedClosures = ['3a', '3b', '3c-i', '3c-ii', '4a-i', '4a-ii'];

/** Every unit ledger row belongs to one of these replay suites. */
const unitSuites = ['votes', 'transitions', 'operations'];

/**
 * Register a suite's exact-difference and observation-count assertions.
 * @param suite - Responsibility of the unit suite that runs these histories.
 * @param modes - Independent construction modes exercised for each history.
 * @param caseCount - Total number of exercised histories, including strict matches.
 * @returns A judge that compares one history and records the case it exercised.
 */
export function createStrategyJudge(
  suite: 'votes' | 'transitions' | 'operations',
  caseCount: number,
  modes: readonly StrategyMode[],
) {
  const runs = modes.map((mode) => {
    const { unit, render } = ledgers[mode];
    const records = unit.filter((row) => row.suite === suite);
    const exercised = new Set<string>();
    afterAll(() => {
      expect(
        [...unit, ...render].filter(({ closingSlice }) =>
          mode === 'public'
            ? closingSlice !== '4b'
            : !selectedClosures.includes(closingSlice),
        ),
      ).toEqual([]);
      expect(unit.filter((row) => !unitSuites.includes(row.suite))).toEqual([]);
      expect(exercised.size, 'executed strategy histories').toBe(caseCount);
      expect(records.filter(({ form }) => !exercised.has(form))).toEqual([]);
    });
    return { records, exercised, mode };
  });
  return (form: StrategyHistory) => {
    for (const { records, exercised, mode } of runs) {
      expect(exercised.has(form.name), 'unique strategy case identifier').toBe(
        false,
      );
      exercised.add(form.name);
      const observed = compareStrategyHistory(form, mode);
      expect(observed.referenceCount, 'executed reference boundaries').toBe(
        form.boundaries,
      );
      const expected = records
        .filter((row) => row.form === form.name)
        .map(({ closingSlice: _, suite: _suite, ...row }) => row);
      expect(
        observed.differences.map(key).sort(),
        'STRICT_STRATEGY ' + mode + ' ' + JSON.stringify(observed.differences),
      ).toEqual(expected.map(key).sort());
      const isRefused = expected.some(
        ({ operation }) => operation === 'construction',
      );
      expect(observed.comparedCount, 'executed comparisons').toBe(
        isRefused ? 1 : form.boundaries,
      );
    }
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
