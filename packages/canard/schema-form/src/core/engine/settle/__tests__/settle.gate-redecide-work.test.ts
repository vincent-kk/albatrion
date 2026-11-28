import { afterEach, expect, it, vi } from 'vitest';

import type { BlueprintSchema } from '../../blueprint';
import { engineModes } from '../../utils/cache/engineModes';
import * as gateEvaluation from '../utils/gates/evaluateGate';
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

/**
 * Write one source of a form with root-hosted gated fields and count the decisions judged.
 * @param size - Number of source and gated field pairs on the root
 * @returns Decisions judged at round ends, decisions evaluated, log entries left after the write, and the gated field it admits
 */
const writeOneOfGatedFields = (size: number) => {
  const properties: Record<string, BlueprintSchema> = {};
  for (let index = 0; index < size; index++) {
    properties['s' + index] = { type: 'number' };
    properties['g' + index] = {
      type: 'string',
      default: 'd',
      controls: { active: `../s${index} === 1` },
    };
  }
  const { root } = mountPublicTree({ type: 'object', properties }, {});
  const create = settlement.createSettlementContext;
  const contexts: ReturnType<typeof create>[] = [];
  vi.spyOn(settlement, 'createSettlementContext').mockImplementation(
    (...args) => {
      const context = create(...args);
      contexts.push(context);
      return context;
    },
  );
  const evaluate = gateEvaluation.evaluateGate;
  let evaluated = 0;
  vi.spyOn(gateEvaluation, 'evaluateGate').mockImplementation(
    (gate, context, owner, edgeName, reference) => {
      if (!reference) evaluated++;
      return evaluate(gate, context, owner, edgeName, reference);
    },
  );
  root.find('/s0')?.setValue(1);
  vi.restoreAllMocks();
  let judged = 0;
  let retained = 0;
  for (const context of contexts) {
    judged += context.redecideMetrics?.checks ?? 0;
    retained += context.decisionLog?.length ?? 0;
  }
  return {
    judged,
    evaluated,
    retained,
    g0: Reflect.get(Object(root.value), 'g0'),
  };
};

it.each([
  [10, 40],
  [100, 400],
  [1000, 4000],
])(
  'a write among %i root-hosted gated fields judges the %i decisions its rounds evaluated and keeps none after the computation',
  (size, decisions) => {
    engineModes.setMode('gateWheel', 'record');
    expect(writeOneOfGatedFields(size)).toStrictEqual({
      judged: decisions,
      evaluated: decisions,
      retained: 0,
      g0: 'd',
    });
  },
);

it('a write whose gates sit on a nested host keeps no decision after the computation', () => {
  const properties: Record<string, BlueprintSchema> = {};
  for (let index = 0; index < 10; index++)
    properties['h' + index] = {
      type: 'object',
      properties: {
        s: { type: 'number' },
        g: { type: 'string', default: 'd', controls: { active: '../s === 1' } },
      },
    };
  const { root } = mountPublicTree({ type: 'object', properties }, {});
  const create = settlement.createSettlementContext;
  const contexts: ReturnType<typeof create>[] = [];
  vi.spyOn(settlement, 'createSettlementContext').mockImplementation(
    (...args) => {
      const context = create(...args);
      contexts.push(context);
      return context;
    },
  );
  root.find('/h0/s')?.setValue(1);
  vi.restoreAllMocks();
  expect(Reflect.get(Object(root.value), 'h0')).toStrictEqual({ s: 1, g: 'd' });
  expect(
    contexts.map((context) => context.decisionLog?.length ?? 0),
  ).toStrictEqual(contexts.map(() => 0));
});

it('a load with 10 or 1,000 unrelated fields compares the same decisions and asks for the same extra rounds', () => {
  engineModes.setMode('gateWheel', 'record');
  const small = loadWithUnrelatedFields(10);
  const large = loadWithUnrelatedFields(1000);
  expect(small.f).toBe('B');
  expect(small.totals).toStrictEqual({ checks: 25, rounds: 1 });
  expect(large).toStrictEqual(small);
});
