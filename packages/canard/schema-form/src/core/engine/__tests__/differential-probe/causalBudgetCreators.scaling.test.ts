import { expect, it } from 'vitest';

import { writtenEmptyBudgetRows } from '../step-reference/fixtures/causalBudgetCreators';
import { createEngine } from './engine/createEngine';
import { readDiagnostics } from './engine/readDiagnostics';
import { runBoundary } from './engine/runBoundary';

/**
 * The rows are the answer of the Lean model. The formula of the row that was there runs in the wave in which the handler
 * clears the row, and its arguments never change again; the formulas and handlers of the new rows run once for each.
 */
it.each([3, 513])(
  'settles %s empty rows a handler writes over a row with a formula',
  (size) => {
    const form = writtenEmptyBudgetRows(size);
    if (!form.write) throw new Error('Missing write that grows the list');
    const engine = createEngine(form);
    runBoundary(engine, { kind: 'load', value: form.data }, true, undefined);
    const { exit } = runBoundary(engine, form.write, false, undefined);
    expect(exit).toStrictEqual({ threw: false });
    expect(engine.root.outputValue).toEqual({
      mode: size,
      rows: [
        {},
        ...Array.from({ length: size - 1 }, () => ({
          marker: size,
          trigger: size,
        })),
      ],
    });
    expect(readDiagnostics(engine.reports)).toEqual([]);
  },
  20_000,
);
