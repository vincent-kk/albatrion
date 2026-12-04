import { expect, it } from 'vitest';

import type { ProjectionState } from '../types/projectionState';
import { collectEquations } from '../utils/graph/collectEquations';
import { projectField } from '../utils/projection/projectField';
import { readDeclarationBinding } from '../utils/selection/declarationBinding';
import { settleEquations } from '../utils/graph/settleEquations';
import { LayoutShape } from '../utils/graph/settleLayout/relations/LayoutShape';
import { makeSolveInput } from './makeSolveInput';

it('compares ordered types even when the projected occurrence count agrees', () => {
  const { root } = settleEquations(
    makeSolveInput({ type: ['number', 'string'] }, 1),
    false,
  );
  const before = new LayoutShape();
  before.record(root);
  const same = new LayoutShape(before.frames);
  same.record(root);
  expect(same.isUnchanged).toBe(true);
  expect(same.frames).toBe(before.frames);
  const reordered = new LayoutShape(before.frames);
  reordered.record({ ...root, types: ['string', 'number'] });
  expect(reordered.isUnchanged).toBe(false);
});

it('shares a compact formula frame and still distinguishes its ordered coordinates', () => {
  const input = makeSolveInput({
    type: ['number', 'string'],
    controls: { derived: '1' },
  }, 1);
  const before = new LayoutShape();
  const state: ProjectionState = {
    input,
    layoutShape: before,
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
  expect(before.frames[0]).toBe(equation.rule);
  expect(readDeclarationBinding(root.declarations[0])).toHaveProperty('authored');

  const unchanged = new LayoutShape(before.frames);
  unchanged.record(root);
  expect(unchanged.isUnchanged).toBe(true);
  const reordered = new LayoutShape(before.frames);
  reordered.record({ ...root, types: ['string', 'number'] });
  expect(reordered.isUnchanged).toBe(false);
  const addedAlternates = new LayoutShape(before.frames);
  addedAlternates.record({ ...root, equationChildren: [] });
  expect(addedAlternates.isUnchanged).toBe(false);
  const withoutProof = projectField({ ...state, layoutShape: undefined }, input.blueprint.root, []);
  expect(readDeclarationBinding(withoutProof.declarations[0])).toBe(withoutProof.declarations[0]);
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
