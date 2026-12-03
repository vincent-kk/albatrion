import { expect, it } from 'vitest';

import {
  computedBudgetRows,
  nestedBudgetDemand,
  pairedBudgetArrays,
  resetBudgetRows,
  writtenEmptyBudgetRows,
} from '../step-reference/fixtures/causalBudgetCreators';
import { observeCausalBudget } from '../step-reference/fixtures/observeCausalBudget';
import { normalizeBudgetMembers } from './comparison/normalizeBudgetMembers';
import { createEngine } from './engine/createEngine';
import { readDiagnostics } from './engine/readDiagnostics';
import { runBoundary } from './engine/runBoundary';
import { spySettlement } from './engine/spySettlement';
import { runForm } from './runForm';

it.each([
  pairedBudgetArrays(true),
  pairedBudgetArrays(false),
  computedBudgetRows,
  nestedBudgetDemand,
  resetBudgetRows,
])(
  'matches lineage for $name',
  (form) => {
    const spies = spySettlement();
    try {
      const result = runForm(
        {
          ...form,
          operations:
            form === resetBudgetRows
              ? [
                  { kind: 'push', path: '/rows', value: 0 },
                  { path: '/rows/0', value: 1000 },
                ]
              : form.write
                ? [form.write]
                : undefined,
        },
        spies,
        undefined,
        20_000,
      );
      expect(result.differences).toEqual([]);
      expect(result.outside).toBeUndefined();
    } finally {
      spies.restore();
    }
  },
  20_000,
);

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
    expect(load.error).toBeUndefined();

    const actual = runBoundary(engine, form.write, false, undefined);
    const { result } = observeCausalBudget(form);
    expect(Boolean(actual.error)).toBe(Boolean(result.error));
    expect(engine.root.outputValue).toEqual(result.readings.get('')?.output);
    expect(readDiagnostics(engine.reports, actual.error)).toEqual(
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
