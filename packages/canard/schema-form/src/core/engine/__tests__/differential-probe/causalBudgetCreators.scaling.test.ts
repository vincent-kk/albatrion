import { expect, it } from 'vitest';

import { writtenEmptyBudgetRows } from '../step-reference/fixtures/causalBudgetCreators';
import { observeCausalBudget } from '../step-reference/fixtures/observeCausalBudget';
import { normalizeBudgetMembers } from './comparison/normalizeBudgetMembers';
import { createEngine } from './engine/createEngine';
import { readDiagnostics } from './engine/readDiagnostics';
import { runBoundary } from './engine/runBoundary';

it.each([
  { size: 3, rows: 3, exhausted: false },
  { size: 513, rows: 1, exhausted: true },
])(
  'matches the budget of children created inside $size written empty rows',
  ({ size, rows, exhausted }) => {
    const form = writtenEmptyBudgetRows(size);
    if (!form.write) throw new Error('Missing write that grows the list');
    const engine = createEngine(form);
    const load = runBoundary(
      engine,
      { kind: 'load', value: form.data },
      true,
      undefined,
    );
    expect(load.exit).toStrictEqual({ threw: false });

    const actual = runBoundary(engine, form.write, false, undefined);
    const { result } = observeCausalBudget(form);
    expect(actual.exit.threw).toBe(Boolean(result.error));
    // A write that spends the budget is discarded, so the form still reads as it did after the load.
    expect(engine.root.outputValue).toEqual(
      exhausted
        ? { mode: 1, rows: [{ marker: 1, trigger: 1 }] }
        : result.readings.get('')?.output,
    );
    expect(readDiagnostics(engine.reports)).toEqual(
      result.error
        ? [
            {
              kind: 'budget',
              members: normalizeBudgetMembers(result.error.members),
            },
          ]
        : [],
    );
    expect(result.readings.get('/rows')?.output).toHaveLength(rows);
    expect(result.error?.kind).toBe(exhausted ? 'inject' : undefined);
    if (exhausted)
      expect(result.error?.members.map(({ path }) => path)).toEqual(
        Array.from(
          { length: size - 1 },
          (_, index) => '/rows/' + (index + 1) + '/trigger',
        ),
      );
  },
  20_000,
);
