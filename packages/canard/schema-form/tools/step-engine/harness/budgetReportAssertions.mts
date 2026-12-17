import { packageRoot } from '../paths.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { readRefusal } from '../judge/readRefusal.mts';

import type { Report } from '../../../src/core/engine/processes/calculate/structures/contract/types/operationOutcome.ts';

type Budget = Extract<Report, { kind: 'budget' }>;
type PublishedBudget = { details: Pick<Budget, 'phase' | 'cause'> };
type Sample = {
  routes: string[];
  reports: PublishedBudget[];
  budgets: (Pick<Budget, 'participants' | 'iterations'> & { name: string })[];
};

const thisFile = fileURLToPath(import.meta.url);
const extentRegister = fileURLToPath(new URL('seedBudgetExtent.mjs', import.meta.url));
if (!process.argv[2]?.startsWith('--sample')) {
  const frozen = JSON.parse(readFileSync(new URL('../fixtures/fixed-records/budget-reports.json', import.meta.url), 'utf8'));
  function readReports(sample: string): Sample {
    const result = spawnSync(process.execPath, [
      '--import', 'tsx',
      ...(sample === '--sample-arms' ? ['--import', extentRegister] : []),
      thisFile, sample,
    ], { encoding: 'utf8', timeout: 40_000 });
    assert.equal(result.status, 0, result.stderr || result.error?.message);
    return JSON.parse(result.stdout);
  }
  if (!process.env.BR9_BUDGET_CASE) {
    const sample = readReports('--sample');
    assert.deepEqual(sample.routes, ['core', 'refused', 'core']);
    assert.deepEqual(sample.reports, frozen.publicSamples);
    console.log('budgetReportAssertions: two budget reports and one construction refusal');
  }
  const sample = readReports('--sample-arms');
  assert.equal(sample.budgets.length, sample.reports.length);
  for (const [i, report] of sample.reports.entries()) {
    const { name, participants, iterations } = sample.budgets[i];
    assert.equal(iterations, report.details.cause === 'loop' || report.details.phase === 'inject' ? 64 : undefined, name);
    assert.equal(sample.routes[i], 'core', name);
    assert.deepEqual(report, frozen.publicArms[name], name);
    assert.ok(participants.length, name);
    for (const participant of participants) {
      assert.ok(participant.schemaPath, name + ' schemaPath');
      const expectedKind = { inject: 'injectTo', solve: 'derived', materialize: 'derived', default: 'default' };
      assert.equal(participant.kind, expectedKind[report.details.phase], name + ' kind');
    }
  }
  console.log('budgetReportAssertions: ' + sample.budgets.map(({ name }) => name).join(', '));
} else {
  const surface = packageRoot + '/src/core/surface/utils/binding';
  const { buildFieldNodeTree } = await import(surface + '/buildFieldNodeTree.ts');
  const { mountFieldNode } = await import(surface + '/mountFieldNode.ts');
  const { applyAction } = await import(packageRoot + '/src/core/engine/__tests__/differential-probe/engine/applyAction.ts');

  const number = { type: 'number' };
  const object = (properties: Record<string, unknown>) => ({ type: 'object', properties });
  const schemaA = object({
    count: number,
    rows: { type: 'array', items: object({
      price: { ...number, controls: { derived: '../total === undefined ? 1 : ../total + 1' } },
      total: { ...number, controls: { derived: '../price' } },
      note: { type: 'string' },
    }) },
  });
  const schemaGate = object({
    x: { type: 'string', default: 'D', controls: { active: '../x === undefined' } },
    y: { type: 'string', controls: { active: '../x !== undefined' } },
  });
  const schemaInjection = object({
    a: { ...number, controls: { injectTo: (value: number) => value ? [['/b', value + 1]] : null } },
    b: { ...number, controls: { injectTo: (value: number) => value ? [['/a', value + 1]] : null } },
  });
  const original = [
    ['array item', schemaA, { count: 1, rows: [] }, { kind: 'insert', path: '/rows', index: 0, value: { note: 'first' } }, 'solve', 'loop'],
    ['refused gate loop', schemaGate, { y: 'v' }, null, 'solve', 'loop'],
    ['injection cycle', schemaInjection, { a: 0, b: 0 }, { path: '/a', value: 1 }, 'inject', 'lineage'],
  ] as const;
  const term = (i: number) => `((../items)[${i}] === undefined ? 0 : ((../items)[${i}])["price"])`;
  const itemArms = ['../price + ../../../total', '../../../total === 0 ? 0 : ../price * 100 / ../../../total'].map((derived, index) => [
    'percent and total ' + index,
    object({
      items: { type: 'array', items: object({ price: number, percent: { ...number, controls: { derived } } }) },
      total: { ...number, controls: { derived: [0, 1].map(term).join(' + ') } },
    }),
    { items: [{ price: 1 }, { price: 3 }] },
    { path: '/total', value: 10 },
    'solve',
    'loop',
  ] as const);
  const laterSolve = object({
    kick: { ...number, controls: { injectTo: (value: number) => value ? { '../armed': 1 } : null } },
    armed: number,
    a: { ...number, controls: { derived: '../armed === 1 ? (../b ?? 0) + 1 : 0' } },
    b: { ...number, controls: { derived: '../a' } },
  });
  const ref = { $ref: '#/$defs/Node' };
  const materialization = {
    ...object({ go: { type: 'boolean' }, tree: { ...ref, controls: { derived: '/go ? @.result : undefined' } } }),
    $defs: { Node: { type: 'array', items: ref } },
  };
  const extent = {
    ...ref,
    controls: { derived: '@.grown' },
    $defs: materialization.$defs,
  };
  const defaults = {
    ...object({ rows: { type: 'array', items: ref } }),
    $defs: { Node: object({ next: { ...ref, default: {} } }) },
  };
  const arms = [
    ...itemArms,
    ['write a from absent to zero', injectionBudgetSchema(), { c: 1 }, [{ path: '/c', value: 5 }, { path: '/a', value: 0 }], 'inject', 'lineage'],
    ['loop after reaction', laterSolve, { kick: 0, armed: 0 }, { path: '/kick', value: 1 }, 'solve', 'loop'],
    ['array expansion', extent, [], { kind: 'context', value: { grown: [[]] } }, 'solve', 'arrayExpansion'],
    ['recursive default', defaults, { rows: [] }, { kind: 'insert', path: '/rows', index: 0, value: {} }, 'default', 'lineage'],
    ['materialization volume', materialization, { go: false, tree: [] }, { path: '/go', value: true }, 'materialize', 'lineage', { result: [Array.from({ length: 513 }, () => [])] }],
  ] as const;
  const extra = process.argv[2] === '--sample-arms';
  const scenes = extra ? arms.filter(([name]) => !process.env.BR9_BUDGET_CASE || name === process.env.BR9_BUDGET_CASE) : original;
  const reports = [];
  const routes = [];
  const budgets: Sample['budgets'] = [];
  assert.ok(scenes.length, 'budget probe must select at least one scene');
  for (const scene of scenes) {
    const [name, schema, initial, action, phase, cause] = scene;
    const context = scene[6];
    const errors: any[] = [];
    let root;
    try {
      root = buildFieldNodeTree({
        jsonSchema: schema, defaultValue: initial, validationMode: 0, context,
        errorReporter: { hasConsumer: () => true, report: (report: unknown) => errors.push(report) },
      });
    } catch (error) {
      if (name !== 'refused gate loop' || !['gate', 'loop'].includes(readRefusal(error) ?? ''))
        throw error;
      routes.push('refused');
      continue;
    }
    assert.notEqual(name, 'refused gate loop', 'gate loop must fail before mount');
    try {
      mountFieldNode(root, undefined, undefined, { deferValidation: true });
      if (extra) {
        const engine = root.runtime.settlementState?.engine;
        if (engine) {
          const operate = engine.operate;
          engine.operate = (...args: Parameters<typeof operate>) => {
            const outcome = operate(...args);
            if (outcome.kind === 'settled')
              for (const report of outcome.reports)
                if (report.kind === 'budget') budgets.push({ name, participants: report.participants, iterations: report.iterations });
            return outcome;
          };
        }
      }
      if (name === 'array expansion') globalThis[Symbol.for('budgetExtentSeed')] = true;
      try {
        for (const step of Array.isArray(action) ? action : action ? [action] : []) applyAction(root, step);
      } finally {
        globalThis[Symbol.for('budgetExtentSeed')] = false;
      }
    } catch (error) {
      assert.equal((error as { code?: string }).code, 'SCHEMA_FORM_ERROR.BUDGET_EXCEEDED', name + ': ' + (error as Error).message);
    }
    const budget = errors.filter(({ code }) => code === 'SCHEMA_FORM_ERROR.BUDGET_EXCEEDED');
    assert.equal(budget.length, 1, name);
    assert.equal(budget[0].details.phase, phase, name);
    assert.equal(budget[0].details.cause, cause, name);
    routes.push('core');
    const { stack, ...error } = budget[0].error.toJSON();
    reports.push({ ...budget[0], error });
  }
  console.log(JSON.stringify({ routes, reports, budgets }));
}

/** The reduced a-and-b firing cycle shared by both public arms and the raw probe. */
function injectionBudgetSchema() {
  return { type: 'object', properties: {
    a: { type: 'number', controls: { injectTo: (value: unknown) => typeof value === 'number' ? { '../b': value + 1 } : {} } },
    b: { type: 'number', controls: { injectTo: (value: unknown) => typeof value === 'number' ? { '../a': value + 1 } : {} } },
    c: { type: 'number' },
    d: { type: 'number', controls: { derived: '../c * 2' } },
  } };
}

