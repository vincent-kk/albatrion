import type { RenderResult } from '@testing-library/react';
import { afterAll, expect } from 'vitest';

import type { FormHandle } from '@/schema-form/components/Form';
import type { FormErrorRecord } from '@/schema-form/errors';

import { compareStrategyObservations } from './compareStrategyObservations';
import ledger from './ledger.json';
import type { StrategyLedgerEntry } from './types';

/** Literal construction observations accepted by the migration gates. */
const renderLedger: readonly StrategyLedgerEntry[] = ledger.render;

/** Render witnesses that performed a real mount attempt. */
const exercised = new Set<string>();

afterAll(() => {
  expect(exercised.size, 'executed render construction comparisons').toBe(5);
  expect(renderLedger.filter(({ form }) => !exercised.has(form))).toEqual([]);
});

/**
 * Guard a real Form mount by the exact recorded construction difference.
 * @param form - Render witness registered in the ledger.
 * @param ref - Handle reference published by a successful Form mount.
 * @param mount - Mount function invoking the actual React binding with its error observer.
 * @returns The view when the public engine permits the form.
 */
export function expectStrategyRenderConstruction(
  form: string,
  ref: { readonly current: FormHandle | null },
  mount: (onError: (record: FormErrorRecord) => void) => RenderResult,
): RenderResult | undefined {
  expect(exercised.has(form), 'unique render witness identifier').toBe(false);
  exercised.add(form);
  const reports: FormErrorRecord[] = [];
  const view = mount((record) => reports.push(record));
  const errors = reports.filter(({ level }) => level === 'error');
  const path = String(
    errors[0]?.schemaPath ?? errors[0]?.details?.schemaPath ?? '#',
  );
  const construction = {
    mounted: ref.current?.node !== undefined,
    errors: errors.map(({ code, message, origin, details }) => ({
      code,
      message,
      origin,
      details,
    })),
  };
  const differences = compareStrategyObservations(
    form,
    'construction',
    new Map([[path, { construction }]]),
    new Map([[path, { construction: { mounted: true, errors: [] } }]]),
  );
  const expected = renderLedger
    .filter((row) => row.form === form)
    .map(({ closingSlice: _, suite: _suite, ...row }) => row);
  expect(differences, 'STRICT_STRATEGY ' + JSON.stringify(differences)).toEqual(
    expected,
  );
  return construction.mounted ? view : undefined;
}
