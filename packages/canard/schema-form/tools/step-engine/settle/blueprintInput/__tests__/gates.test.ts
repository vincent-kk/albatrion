// Run from the verify schema-form workspace with node --import tsx --import <copy>/harness/register.mjs --test.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import type { ModelValue } from '@/schema-form/core/engine/settle/types/modelData';
import type { GateFrame } from '@/schema-form/core/engine/settle/solve/types/boundDeclaration';
import type { BoundGate } from '@/schema-form/core/engine/settle/solve/types/boundGate';
import type { ProjectedField } from '@/schema-form/core/engine/settle/solve/types/projectedField';
import type { ProjectionState } from '@/schema-form/core/engine/settle/solve/types/projectionState';
import { bindGate } from '@/schema-form/core/engine/settle/solve/utils/selection/bindGate';
import { evaluateCondition } from '@/schema-form/core/engine/settle/solve/utils/selection/evaluateCondition';
import { isUnconditionalGate } from '@/schema-form/core/engine/settle/solve/utils/selection/isUnconditionalGate';
import { readActiveGatedBranches } from '@/schema-form/core/engine/settle/solve/utils/view/readActiveGatedBranches';
import { readFieldNodeGuard } from '@/schema-form/core/engine/validation';

import { workload } from '../../../core-m1/p5/trace-gate-workload.mts';
import {
  boundaries, integerKey, length, reduced, revisions, scenes, witnesses,
} from '../../../judge/gates-def/scenes.mjs';
import { blueprint, type Blueprint, type BlueprintGate, type BlueprintSchema, type PropertyDeclaration } from '../../../blueprint';
import type { ContributionInput, EdgeInput, GateInput } from '../../types/engineContract/formInput';
import { buildGuard } from '../utils/buildGuard';
import { describeBlueprint } from '../utils/describeBlueprint';
import { contributionSources } from '../utils/sources/contributionSources';

type SceneOperation = {
  readonly kind?: string;
  readonly path?: string;
  readonly value?: ModelValue;
  readonly merge?: boolean;
};

type GuardDecision = { value: boolean | undefined; hasError: boolean };

function* edges(root: EdgeInput) {
  const visited = new Set<EdgeInput>();
  const pending = [root];
  while (pending.length) {
    const edge = pending.pop()!;
    if (visited.has(edge)) continue;
    visited.add(edge);
    yield edge;
    const { properties, prefix, items } = edge.layout();
    pending.push(...properties, ...prefix.flat(), ...(items ?? []));
  }
}

function* gates(roots: readonly GateInput[]) {
  const visited = new Set<GateInput>();
  const pending = [...roots];
  while (pending.length) {
    const gate = pending.pop()!;
    if (visited.has(gate)) continue;
    visited.add(gate);
    yield gate;
    pending.push(...gate.prerequisites);
  }
}

function productBinding(
  declaration: PropertyDeclaration,
  gate: BlueprintGate,
): BoundGate {
  let gateFrame: GateFrame = { pointer: '' };
  for (let index = 0; index < gate.hostEdges.length; index++)
    gateFrame = { pointer: gateFrame.pointer + '/child', parent: gateFrame };
  const state = { expressions: new Map() } as Pick<ProjectionState, 'expressions'> as ProjectionState;
  // Exercise the product's argument view over a supplied host value, independent of target admission.
  return bindGate(state, gate, { ...declaration, gateFrame }, '/separate-target', new Map());
}

function productDecision(
  analysis: Blueprint,
  binding: BoundGate,
  output: ModelValue,
  validator: unknown,
) {
  let argument: unknown;
  const input = {
    blueprint: analysis,
    predicate: (_condition: unknown, value: unknown, gate: BlueprintGate) => {
      argument = value;
      const result: unknown = readFieldNodeGuard({ blueprint: analysis, validator }, gate)?.(value);
      if (result !== undefined && typeof result !== 'boolean') throw new TypeError('Invalid guard result');
      return result;
    },
  } satisfies Pick<ProjectionState['input'], 'blueprint' | 'predicate'>;
  const root = { output, pointer: '', isLive: false } as Pick<ProjectedField, 'output' | 'pointer' | 'isLive'>;
  const decision = evaluateCondition(
    { input } as ProjectionState,
    { ...binding, prerequisites: [] },
    root as ProjectedField,
  );
  assert.ok(decision, 'The supplied view must reach the product guard');
  return { argument, decision: { value: decision.value, hasError: decision.error !== undefined } };
}

function readDecision(evaluate: () => boolean | undefined): GuardDecision {
  try {
    return { value: evaluate(), hasError: false };
  } catch {
    return { value: undefined, hasError: true };
  }
}

function productBranch(declaration: PropertyDeclaration): ContributionInput['gatedBranch'] {
  // A single declaration cannot emit a group. Give the product a second selected branch next to it.
  const last = [...declaration.schemaPath.matchAll(/\/oneOf\/(\d+)(?=\/|$)/g)].at(-1);
  if (!last) return undefined;
  const peerPosition = last[1] === '0' ? 1 : 0;
  const peerPath = declaration.schemaPath.slice(0, last.index) + '/oneOf/' + peerPosition;
  const peer: PropertyDeclaration = {
    ...declaration,
    schemaPath: peerPath,
    gates: [{
      kind: 'active', schemaPath: peerPath + '/controls/active', condition: true,
      hostEdges: [], evaluationReads: [],
    }],
  };
  const group = readActiveGatedBranches([declaration, peer])?.[0];
  return group && { schemaPath: group.schemaPath, position: group.branches[0] };
}

function inputGroups(contributions: readonly ContributionInput[]) {
  const groups = new Map<string, number[]>();
  for (const { gatedBranch } of contributions) {
    if (!gatedBranch) continue;
    const { schemaPath, position } = gatedBranch;
    const branches = groups.get(schemaPath) ?? [];
    if (!branches.includes(position)) branches.push(position);
    groups.set(schemaPath, branches);
  }
  const result = [...groups].flatMap(([schemaPath, branches]) =>
    branches.length > 1 ? [{ schemaPath, branches }] : []);
  return result.length ? result : undefined;
}

function authoredGates(declaration: PropertyDeclaration) {
  const result = new Map<string, BlueprintGate>();
  const pending = [...declaration.gates];
  while (pending.length) {
    const gate = pending.pop()!;
    if (isUnconditionalGate(gate)) continue;
    const key = JSON.stringify([gate.schemaPath, gate.isNegated === true]);
    if (result.has(key)) continue;
    result.set(key, gate);
    pending.push(...(gate.appliesWhen ?? []));
  }
  return result;
}

function compareForm(
  schema: BlueprintSchema,
  values: readonly ModelValue[],
  label: string,
  validator: unknown,
) {
  const analysis = blueprint(schema);
  const guard = buildGuard(analysis, validator);
  const conditions = new Set<string>();
  const guardConditions = new Set<string>();
  let comparisons = 0;
  let branchMarks = 0;
  let branchGroups = 0;
  for (const edge of edges(describeBlueprint(analysis).root)) {
    const selected: PropertyDeclaration[] = [];
    for (const contribution of edge.contributions) {
      const source = contributionSources.get(contribution);
      assert.ok(source, label);
      const { declaration } = source;
      selected.push(declaration);
      const context = `${label} ${declaration.schemaPath}`;
      assert.deepEqual(contribution.gatedBranch, productBranch(declaration), `${context} gatedBranch`);
      if (contribution.gatedBranch) branchMarks++;
      const authored = authoredGates(declaration);
      const described = [...gates(contribution.gates)];
      const keyOf = ({ schemaPath, negated }: GateInput) => JSON.stringify([schemaPath, negated]);
      assert.deepEqual(new Set(described.map(keyOf)), new Set(authored.keys()), `${context} condition locations`);
      for (const gate of described) {
        const original = authored.get(keyOf(gate))!;
        conditions.add(JSON.stringify([original.kind, gate.schemaPath]));
        if (original.kind !== 'if') {
          assert.ok(!('guarded' in gate.condition), `${context} guarded kind`);
          continue;
        }
        assert.ok('guarded' in gate.condition, `${context} guarded kind`);
        const binding = productBinding(declaration, original);
        assert.deepEqual(gate.condition.names, binding.ifNames, `${context} ${gate.schemaPath} names`);
        if (guardConditions.has(gate.schemaPath)) continue;
        guardConditions.add(gate.schemaPath);
        for (const value of values) {
          const { argument, decision } = productDecision(analysis, binding, value, validator);
          assert.deepEqual(readDecision(() => guard(gate, argument)), decision,
            `${context} ${gate.schemaPath} guard decision for ${JSON.stringify(value)}`);
          comparisons++;
        }
      }
    }
    const expected = readActiveGatedBranches(selected);
    assert.deepEqual(inputGroups(edge.contributions), expected, `${label} edge ${edge.name} branch groups`);
    branchGroups += expected?.length ?? 0;
  }
  const productGuards = new Set(analysis.fragments.flatMap(({ gates }) =>
    gates.flatMap((gate) => gate.kind === 'if' ? [gate.schemaPath] : [])));
  assert.deepEqual(guardConditions, productGuards, `${label} product guard coverage`);
  return { conditions: conditions.size, guards: guardConditions.size, comparisons, branchMarks, branchGroups };
}

// All judge guard hosts are roots. Include complete load and write views, partial writes and absent inputs.
function* sceneValues(operations: readonly SceneOperation[]): Iterable<ModelValue> {
  yield undefined;
  yield {};
  let host: ModelValue = undefined;
  for (const operation of operations) {
    if (!('value' in operation)) continue;
    const { path, value, merge } = operation;
    if (path === '' || operation.kind === 'load') {
      host = merge ? { ...asRecord(host), ...asRecord(value) } : value;
      yield value;
    } else if (path && /^\/[^/]+$/.test(path)) {
      host = { ...asRecord(host), [path.slice(1)]: value };
    }
    yield host;
  }
}

function asRecord(value: ModelValue) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

test('generator and judge conditions agree with the product blueprint', () => {
  const validator = createTestValidator();
  const counts = { conditions: 0, guards: 0, comparisons: 0, branchMarks: 0, branchGroups: 0 };
  const count = (result: typeof counts) => {
    for (const key of Object.keys(counts) as (keyof typeof counts)[]) counts[key] += result[key];
  };
  for (let seed = 1; seed <= 16; seed++) {
    const { schema, initial } = workload(seed);
    count(compareForm(schema, [initial.value, { open: true }, { open: false }, {}, undefined], `seed ${seed}`, validator));
  }
  for (const generate of [scenes, witnesses, boundaries, reduced, revisions, integerKey, length]) {
    for (const { family, id, schema, ops } of generate()) {
      count(compareForm(schema, [...sceneValues(ops)], `${family} ${id}`, validator));
    }
  }
  assert.ok(counts.guards > 0 && counts.comparisons > 0 && counts.branchGroups > 0);
  console.log(`conditions=${counts.conditions} guarded=${counts.guards} decisions=${counts.comparisons} branchMarks=${counts.branchMarks} branchGroups=${counts.branchGroups} differences=0`);
});

test('whole-host and empty named views preserve undefined and guard failures', () => {
  const schema = {
    type: 'object',
    properties: { flag: { type: 'boolean' } },
    if: { minProperties: 1 },
    then: { properties: { a: { type: 'string' } } },
    else: { properties: { b: { type: 'string' } } },
    allOf: [{ if: true, then: { properties: { c: { type: 'string' } } } }],
  };
  const values = [{ flag: true }, {}, undefined];
  const validator = createTestValidator();
  for (const [label, provider] of [
    ['ordinary', validator],
    ['missing', undefined],
    ['undecided', { ...validator, compileGuard: () => () => undefined }],
    ['throws', createTestValidator('throw')],
    ['non-boolean', createTestValidator('promise')],
    ['compiler failure', { ...validator, compileGuard() { throw new Error('compile failed'); } }],
  ] as const) {
    assert.ok(compareForm(schema, values, label, provider).guards === 2, label);
  }
});

test('the innermost oneOf owns its internal gates, including literal active controls', () => {
  const field = { type: 'string' };
  const schema = {
    type: 'object',
    properties: { enabled: { type: 'boolean' } },
    oneOf: [
      {
        controls: { active: './enabled' },
        oneOf: [
          { properties: { a: field } },
          { controls: { active: true }, properties: { a: field } },
          { controls: { active: './enabled' }, properties: { a: field } },
        ],
      },
      { controls: { active: './enabled' }, properties: { a: field } },
    ],
  };
  compareForm(schema, [], 'nested oneOf', undefined);
  const child = describeBlueprint(blueprint(schema)).root.layout().properties.find(({ name }) => name === 'a');
  assert.ok(child);
  assert.deepEqual(child.contributions.map(({ gatedBranch }) => gatedBranch), [
    undefined,
    { schemaPath: '#/oneOf/0/oneOf', position: 1 },
    { schemaPath: '#/oneOf/0/oneOf', position: 2 },
    { schemaPath: '#/oneOf', position: 1 },
  ]);
});
