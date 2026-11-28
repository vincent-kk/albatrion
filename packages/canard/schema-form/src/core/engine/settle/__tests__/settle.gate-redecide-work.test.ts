import { afterEach, expect, it, vi } from 'vitest';

import type { BlueprintSchema } from '../../blueprint';
import { engineModes } from '../../utils/cache/engineModes';
import * as settlement from '../utils/settlement/createSettlementContext';
import { gateRedecideForms } from './fixtures/gateRedecideForms';
import { mountPublicTree } from './fixtures/mountPublicTree';

/** Count contracts use record mode; shipping skip mode allocates no counters. */
const previousMode = engineModes.gateWheel;
afterEach(() => {
  vi.restoreAllMocks();
  engineModes.setMode('gateWheel', previousMode);
});

/**
 * Load the first redecide form with unrelated string fields beside it and read its counters.
 * @param unrelated - Number of ungated string fields added to the root
 * @returns The redecide counters of the load's settlements, summed, and the root value of the form fields
 */
const loadWithUnrelatedFields = (unrelated: number) => {
  const form = gateRedecideForms[0];
  const schema = form.schema;
  if (typeof schema !== 'object') throw new Error('Expected an object schema');
  const authored: Record<string, BlueprintSchema> =
    Reflect.get(Object(schema), 'properties') ?? {};
  const properties: Record<string, BlueprintSchema> = { ...authored };
  for (let index = 0; index < unrelated; index++)
    properties['u' + index] = { type: 'string' };
  const create = settlement.createSettlementContext;
  const contexts: ReturnType<typeof create>[] = [];
  vi.spyOn(settlement, 'createSettlementContext').mockImplementation(
    (...args) => {
      const context = create(...args);
      contexts.push(context);
      return context;
    },
  );
  const { root } = mountPublicTree({ ...schema, properties }, form.load);
  vi.restoreAllMocks();
  const totals = { checks: 0, rounds: 0 };
  for (const context of contexts) {
    totals.checks += context.redecideMetrics?.checks ?? 0;
    totals.rounds += context.redecideMetrics?.rounds ?? 0;
  }
  return { totals, f: Reflect.get(Object(root.value), 'f') };
};

it('a load with 10 or 1,000 unrelated fields compares the same decisions and asks for the same extra rounds', () => {
  engineModes.setMode('gateWheel', 'record');
  const small = loadWithUnrelatedFields(10);
  const large = loadWithUnrelatedFields(1000);
  expect(small.f).toBe('B');
  expect(small.totals).toStrictEqual({ checks: 25, rounds: 1 });
  expect(large).toStrictEqual(small);
});
