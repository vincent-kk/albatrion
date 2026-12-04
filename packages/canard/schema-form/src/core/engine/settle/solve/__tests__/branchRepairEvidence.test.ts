import { expect, it, vi } from 'vitest';

import type { FieldSource } from '../../types/sourceState';
import type { ProjectedField } from '../types/projectedField';
import type { ProjectionState } from '../types/projectionState';
import { projectField } from '../utils/projection/projectField';
import { ensureProjectionRecipes } from '../utils/projection/recipes/ensureProjectionRecipes';
import { refreshBranchProjection } from '../utils/projection/recipes/refreshBranchProjection';
import { replayBranchProjection } from '../utils/projection/recipes/replayBranchProjection';
import { makeSolveInput } from './makeSolveInput';

/**
 * Bind one ordinary positional child to a retained branch recipe.
 * @param loads - Whether the branch has a typed protection index
 * @returns The current projection and its repair witnesses
 */
function bindArray(loads = false) {
  const input = {
    ...makeSolveInput(
      { type: 'array', items: { type: 'number', controls: { derived: '1' } } },
      [1],
    ),
    ...(loads && { load: { scopes: [[]], anchors: [] } }),
  };
  const state: ProjectionState = {
    input,
    expressions: new Map(),
    decisions: new Map(),
    computed: new Map(),
    tupleEvaluations: new Map(),
    arrayPositions: new Map(),
    recursivePositions: new Map(),
  };
  const root = projectField(state, input.blueprint.root, []);
  const recipes = ensureProjectionRecipes(state.computed);
  const branch = recipes.get(root)?.branch;
  const first = branch?.contributions[0];
  const evidence = first && recipes.get(first.field);
  if (!branch || !first || !evidence)
    throw new Error('Expected the bound root and scalar recipes');
  return { state, root, branch, first, recipes, evidence };
}

it('replays an array branch with the same accepted extent', () => {
  const { state, branch, recipes } = bindArray();
  const current = refreshBranchProjection(
    state, branch, undefined, { targets: new Set(['/0']) }, recipes, projectField,
  );
  expect(current?.output).toEqual([1]);
});

it('declines repair when the accepted array extent changes', () => {
  const { state, branch, recipes } = bindArray();
  const current = refreshBranchProjection(
    state,
    { ...branch, readHeld: () => [1, 2] },
    undefined,
    { targets: new Set(['/0']) },
    recipes,
    projectField,
  );
  expect(current).toBeUndefined();
});

it('keeps a split child when the supplied portion changes', () => {
  const { state, branch, first, recipes, evidence } = bindArray();
  const { slot, path, template } = first.field.source;
  const source: FieldSource = { slot, path, template, storage: 'split', value: 1 };
  const child: ProjectedField = { ...first.field, source };
  recipes.set(child, evidence);
  const project = vi.fn(projectField);
  const current = refreshBranchProjection(
    state,
    { ...branch, contributions: [{ ...first, supplied: 0, field: child }] },
    undefined,
    { targets: new Set(['/other']) },
    recipes,
    project,
  );
  expect(current?.children[0]).toBe(child);
  expect(project).not.toHaveBeenCalled();
});

it('reprojects an explicit gate target even without a local prerequisite match', () => {
  const { state, branch, recipes } = bindArray();
  const project = vi.fn(projectField);
  refreshBranchProjection(
    state,
    branch,
    undefined,
    { targets: new Set(['/0']), decision: 'independent-gate' },
    recipes,
    project,
  );
  expect(project).toHaveBeenCalledOnce();
});

it('refreshes the load protection index with the repaired child', () => {
  const { state, branch, first, recipes } = bindArray(true);
  const current = refreshBranchProjection(
    state, branch, undefined, { targets: new Set(['/0']) }, recipes, projectField,
  );
  expect(current?.children[0]).not.toBe(first.field);
  expect(current?.loadChildren?.get(0)).toBe(current?.children[0]);
});

it('keeps the contribution when both its reading and supply agree', () => {
  const { state, first } = bindArray();
  const replay = replayBranchProjection(
    state, undefined, [1], undefined, projectField, () => first.field,
  );
  expect(replay(first)).toBe(first);
});
