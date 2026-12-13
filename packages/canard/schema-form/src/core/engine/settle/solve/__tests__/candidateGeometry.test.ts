import { expect, it } from 'vitest';

import type { ProjectionState } from '../types/projectionState';
import { settleEquations } from '../utils/graph/settleEquations';
import { collectEquations } from '../utils/graph/collectEquations';
import type { ProjectedField } from '../types/projectedField';
import { CandidateProjection } from '../utils/projection/candidate/rows/CandidateProjection';
import { CheckpointRows } from '../utils/projection/candidate/rows/CheckpointRows';
import { readCheckpointBindings } from '../utils/projection/candidate/rows/readCheckpointBindings';
import { projectField } from '../utils/projection/projectField';
import { expandDeclarationBinding, readDeclarationBinding } from '../utils/selection/declarationBinding';
import { makeSolveInput } from './makeSolveInput';

function compareRows(previous: ProjectedField, current: ProjectedField) {
  const installed = new CheckpointRows();
  installed.record(previous, previous.source);
  const before = installed.finish(false);
  const draft = new CheckpointRows(before);
  const position = draft.reserve(current.source.slot);
  draft.record(current, current.source, {
    children: [],
    isOpaque: false,
    hasLatent: current.equationChildren !== undefined,
    position,
    ordinal: -1,
  });
  return {
    unchanged: draft.hasSameGeometry(current, position, false),
    before: before.rows.read(position.address),
    after: draft.finish(false).rows.read(position.address),
  };
}

it('compares ordered types even when the projected occurrence count agrees', () => {
  const { root } = settleEquations(
    makeSolveInput({ type: ['number', 'string'] }, 1),
    false,
  );
  const same = compareRows(root, root);
  expect(same.unchanged).toBe(true);
  expect(same.after).toBe(same.before);
  expect(compareRows(root, { ...root, types: ['string', 'number'] }).unchanged).toBe(false);
});

it('shares a compact formula frame and still distinguishes its ordered coordinates', () => {
  const input = makeSolveInput({
    type: ['number', 'string'],
    controls: { derived: '1' },
  }, 1);
  const checkpoint = new CheckpointRows();
  const state: ProjectionState = {
    input,
    candidate: new CandidateProjection(),
    checkpoint,
    isCollectingEquations: true,
    expressions: new Map(input.blueprint.expressions.map((rule) => [rule.schemaPath, rule])),
    arrayPositions: new Map(),
    recursivePositions: new Map(),
    decisions: new Map(),
    computed: new Map(),
    tupleEvaluations: new Map(),
  };
  const root = projectField(state, input.blueprint.root, []);
  const [equation] = collectEquations(state, root);
  expect(equation.kind).toBe('derived');
  const { slots, rows } = checkpoint.finish(false);
  const address = slots.get(root.source.slot);
  const row = address === undefined ? undefined : rows.read(address);
  if (!row) throw new Error('Expected installed formula occurrence');
  expect(row.bindings).toBeUndefined();
  expect(row.template).toBe(input.blueprint.root);
  expect(readCheckpointBindings(row)[0]).toHaveProperty('authored', input.blueprint.root.declarations[0]);
  expect(readDeclarationBinding(root.declarations[0])).toHaveProperty('authored');
  expect(compareRows(root, root).unchanged).toBe(true);
  expect(compareRows(root, { ...root, types: ['string', 'number'] }).unchanged).toBe(false);
  expect(compareRows(root, { ...root, equationChildren: [] }).unchanged).toBe(false);
  const withoutProof = projectField({ ...state, checkpoint: undefined, candidate: undefined }, input.blueprint.root, []);
  expect(readDeclarationBinding(withoutProof.declarations[0])).toBe(withoutProof.declarations[0]);
});

it('distinguishes a latent splice from an absent alternate channel', () => {
  const { root } = settleEquations(
    makeSolveInput({ type: 'number', controls: { derived: '1' } }, 1),
    false,
  );
  expect(compareRows(root, { ...root, equationChildren: [] }).unchanged).toBe(false);
});

it('shares immutable input vectors for formulas resolving the same address', () => {
  const { equations } = settleEquations(makeSolveInput({
    type: 'object',
    properties: {
      seed: { type: 'number' },
      a: { type: 'number', controls: { derived: '../seed' } },
      b: { type: 'number', controls: { derived: '/seed' } },
    },
  }, { seed: 3 }), false);
  const [first, second] = equations;
  if (first?.kind !== 'derived' || second?.kind !== 'derived')
    throw new Error('Expected two bound formulas');
  expect(first.rule.arguments).toEqual(['/seed']);
  expect(first.rule.arguments).toBe(second.rule.arguments);
  expect(first.rule.reads).toBe(second.rule.reads);
});

it('keeps a sealed row unchanged when the working layout connects its register', () => {
  const { root } = settleEquations(makeSolveInput({ type: 'number' }, 1), false);
  const checkpoint = new CheckpointRows();
  const address = checkpoint.record(root, root.source);
  const before = checkpoint.finish(false);
  const register = {
    proof: 1,
    order: 1,
    value: { key: { declaration: '#', inputs: [] }, strategy: 'terminal', value: 2, isFormula: false },
  } as const;

  checkpoint.writeFormula(root.source.slot, register);

  expect(before.rows.read(address)?.registers).toBeUndefined();
  expect(checkpoint.finish(false).rows.read(address)?.registers).toBe(register);
});

it('retains wider flags and coordinates at an alternate occurrence', () => {
  const { root } = settleEquations(makeSolveInput({ type: 'number' }, 1), false);
  const rows = new CheckpointRows();
  const first = rows.record(root, root.source);
  const alternate = rows.record({
    ...root,
    rank: [2 ** 18],
    types: ['number', 'string', 'null'],
  }, root.source);
  const checkpoint = rows.finish(false);
  expect(checkpoint.rows.read(first)?.alternate).toBe(-1);
  const row = checkpoint.rows.read(alternate);
  expect(row?.alternate).toBe(first);
  expect(row?.ordinal).toBe(2 ** 18);
  expect(row?.flags).toBeGreaterThanOrEqual(2 ** 12);
});

// A result is a function of the facts its visit consumes: a declaration rebuilt from a row must
// equal the one projection bound when it wrote the row, the non-enumerable binding marker included,
// or a kept reading's attachments differ from a rebuilt walk's in that marker alone.
it('rebuilds a declaration from its row as the projection bound it, binding marker included', () => {
  const input = makeSolveInput({
    type: ['number', 'string'],
    controls: { derived: '1' },
  }, 1);
  const checkpoint = new CheckpointRows();
  const state: ProjectionState = {
    input,
    candidate: new CandidateProjection(),
    checkpoint,
    isCollectingEquations: true,
    expressions: new Map(input.blueprint.expressions.map((rule) => [rule.schemaPath, rule])),
    arrayPositions: new Map(),
    recursivePositions: new Map(),
    decisions: new Map(),
    computed: new Map(),
    tupleEvaluations: new Map(),
  };
  const root = projectField(state, input.blueprint.root, []);
  const { slots, rows } = checkpoint.finish(false);
  const address = slots.get(root.source.slot);
  const row = address === undefined ? undefined : rows.read(address);
  if (!row) throw new Error('Expected the root occurrence row');
  const rebuilt = readCheckpointBindings(row).map(expandDeclarationBinding);
  expect(rebuilt.map(readDeclarationBinding)).toEqual(root.declarations.map(readDeclarationBinding));
  expect(rebuilt.map((declaration) => Reflect.ownKeys(declaration)))
    .toEqual(root.declarations.map((declaration) => Reflect.ownKeys(declaration)));
});
