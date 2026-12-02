import { afterAll, afterEach, expect } from 'vitest';

import { compareStrategyObservations } from './compareStrategyObservations';
import ledger from './ledger.json';
import type {
  StrategyDifference,
  StrategyLedgerEntry,
  StrategyMode,
} from './types';

/**
 * Assert the exact render ledger at each reached migration boundary.
 * @param mode - Construction mode for the real Form witnesses.
 * @param count - Number of witnesses that must attempt a mount.
 * @returns A comparison that permits downstream assertions after equality.
 */
export function createStrategyRenderJudge(mode: StrategyMode, count: number) {
  const records: readonly StrategyLedgerEntry[] = ledger[mode].render;
  const exercised = new Map<string, Set<string>>();
  let currentForm: string | undefined;
  const observed: StrategyDifference[] = [];
  afterEach(() => {
    if (currentForm === undefined) return;
    const expected = records
      .filter((row) => row.form === currentForm)
      .map(({ closingSlice: _, suite: _suite, ...row }) => row);
    currentForm = undefined;
    const actual = observed.splice(0);
    expect(
      actual,
      'STRICT_STRATEGY ' + mode + ' ' + JSON.stringify(actual),
    ).toEqual(expected);
  });
  afterAll(() => {
    expect(exercised.size, 'executed render construction comparisons').toBe(
      count,
    );
    expect(
      records.filter(
        ({ form, operation }) => !exercised.get(form)?.has(operation),
      ),
    ).toEqual([]);
  });
  return (
    form: string,
    operation: string,
    path: string,
    engine: Readonly<Record<string, unknown>>,
    reference: Readonly<Record<string, unknown>>,
  ) => {
    currentForm ??= form;
    expect(form, 'one witness per render history').toBe(currentForm);
    let phases = exercised.get(form);
    if (!phases) exercised.set(form, (phases = new Set()));
    expect(phases.has(operation), 'unique render witness boundary').toBe(false);
    phases.add(operation);
    const differences = compareStrategyObservations(
      form,
      operation,
      new Map([[path, engine]]),
      new Map([[path, reference]]),
    );
    observed.push(...differences);
    return differences.length === 0;
  };
}
