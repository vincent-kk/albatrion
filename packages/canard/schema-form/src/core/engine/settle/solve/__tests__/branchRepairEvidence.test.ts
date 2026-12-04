import { expect, it, vi } from 'vitest';

import type { FieldSource } from '../../types/sourceState';
import type { SolveInput } from '../../types/solve';
import type { ProjectedField } from '../types/projectedField';
import type { ProjectionState } from '../types/projectionState';
import { ChildFrontier } from '../utils/projection/discovery/childFrontier';
import { findProjectedField } from '../utils/projection/findProjectedField';
import { readProjectionOutput } from '../utils/projection/readProjectionOutput';
import { projectField } from '../utils/projection/projectField';
import { BranchContributions } from '../utils/projection/recipes/BranchContributions';
import { ensureProjectionRecipes } from '../utils/projection/recipes/ensureProjectionRecipes';
import { refreshBranchProjection } from '../utils/projection/recipes/refreshBranchProjection';
import { replayBranchProjection } from '../utils/projection/recipes/replayBranchProjection';
import * as childSupply from '../utils/projection/utils/readChildSuppliedValue';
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
  return bindBranch(input);
}

/** Project an independent branch and read its reusable contribution coordinates. */
function bindBranch(input: SolveInput) {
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
  const first = branch?.contributions.at(0);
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
    { ...branch, contributions: BranchContributions.from([{ ...first, supplied: 0, field: child }]) },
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

it('shares stable load coordinates and resolves them through the new version', () => {
  const { state, branch, recipes, root } = bindArray(true);
  const fields = vi.spyOn(BranchContributions.prototype, 'fields');
  try {
    const current = refreshBranchProjection(
      state, branch, undefined, { targets: new Set(['/0']) }, recipes, projectField,
    );
    if (!current) throw new Error('Expected the repaired load projection');
    expect(recipes.get(current)?.branch?.loadRoutes).toBe(branch.loadRoutes);
    expect(current.loadChildren?.get(0)).not.toBe(root.loadChildren?.get(0));
    expect(fields).not.toHaveBeenCalled();
  } finally {
    fields.mockRestore();
  }
});

it('keeps the contribution when both its reading and supply agree', () => {
  const { state, first } = bindArray();
  const replay = replayBranchProjection(
    state, undefined, [1], undefined, projectField, () => first.field,
  );
  expect(replay(first)).toBe(first);
});

it('reaches a repaired named child before enumerating the branch or its frontier', () => {
  const { branch, recipes, root, state } = bindBranch(makeSolveInput(
    {
      type: 'object',
      properties: {
        first: { type: 'number', controls: { derived: '1' } },
        spare: { type: 'number', default: 2 },
      },
    },
    { first: 1, spare: 2 },
  ));
  const fields = vi.spyOn(BranchContributions.prototype, 'fields');
  const supply = vi.spyOn(childSupply, 'readChildSuppliedValue');
  try {
    const current = refreshBranchProjection(
      state, branch, undefined, { targets: new Set(['/first']) }, recipes, projectField,
    );
    if (!current) throw new Error('Expected a version of the named branch');
    const before = findProjectedField(root, '/first');
    const after = findProjectedField(current, '/first');
    expect(after).toBeDefined();
    expect(after).not.toBe(before);
    expect(fields).not.toHaveBeenCalled();
    expect(supply.mock.calls.map(([token]) => token)).toEqual(['first']);
    expect(current.children[0]).toBe(after);
    expect(current.children[1]).toBe(root.children[1]);
    expect(current.output).toEqual(root.output);
  } finally {
    fields.mockRestore();
    supply.mockRestore();
  }
});

it('defers an unaffected compound sibling while preserving its version identity', () => {
  const { branch, recipes, root, state } = bindBranch(makeSolveInput(
    {
      type: 'object',
      properties: {
        left: {
          type: 'object',
          properties: { value: { type: 'number', controls: { derived: '1' } } },
        },
        right: { type: 'array', items: { type: 'number' } },
      },
    },
    { left: { value: 1 }, right: [2, 3] },
  ));
  const previous = findProjectedField(root, '/right');
  const supply = vi.spyOn(childSupply, 'readChildSuppliedValue');
  try {
    const current = refreshBranchProjection(
      state, branch, undefined, { targets: new Set(['/left/value']) }, recipes, projectField,
    );
    if (!current) throw new Error('Expected the repaired object');
    expect(supply.mock.calls.map(([token]) => token)).toEqual(['left', 'value']);
    const next = findProjectedField(current, '/right');
    expect(next?.output).toEqual(previous?.output);
    expect(next?.output).not.toBe(previous?.output);
    expect(findProjectedField(current, '/right')).toBe(next);
  } finally {
    supply.mockRestore();
  }
});

it('reuses typed positions and contribution ranges during positional repair', () => {
  const { branch, recipes, root, state } = bindArray();
  const fields = vi.spyOn(BranchContributions.prototype, 'fields');
  try {
    const current = refreshBranchProjection(
      state, branch, undefined, { targets: new Set(['/0']) }, recipes, projectField,
    );
    if (!current) throw new Error('Expected a repaired positional version');
    expect(readProjectionOutput(current, '/0')).toBe(1);
    expect(fields).not.toHaveBeenCalled();
    expect(current.children[0]).not.toBe(root.children[0]);
    expect(current.output).toEqual(root.output);
  } finally {
    fields.mockRestore();
  }
});

it('keeps unchanged contribution versions and walks only requested frontier paths', () => {
  const { branch, first } = bindBranch(makeSolveInput(
    {
      type: 'object',
      properties: {
        first: { type: 'number', controls: { derived: '1' } },
        candidate: { type: 'number', default: 2 },
      },
    },
    { first: 1, candidate: 2 },
  ));
  const version = branch.contributions;
  expect(version.patching([[0, first]])).toBe(version);
  expect(version.patching([[-1, first]])).toBe(version);
  expect(BranchContributions.from([]).at(0)).toBeUndefined();
  expect(Array.from(version.fields(ChildFrontier.Default), ({ pointer }) => pointer))
    .toEqual(['/candidate']);
});

it('supplies a virtual tuple at its address without reading unrelated child routes', () => {
  const { branch, recipes, root, state } = bindBranch(makeSolveInput(
    {
      type: 'object',
      properties: {
        first: { type: 'number', controls: { derived: '1' } },
        second: { type: 'number' },
        spare: { type: 'number' },
      },
      options: { virtual: { pair: { fields: ['first', 'second'] } } },
    },
    { first: 1, second: 2, spare: 3 },
  ));
  const fields = vi.spyOn(BranchContributions.prototype, 'fields');
  try {
    const current = refreshBranchProjection(
      state, branch, undefined, { targets: new Set(['/first']) }, recipes, projectField,
    );
    if (!current) throw new Error('Expected a repaired virtual tuple version');
    const tuple = findProjectedField(current, '/pair');
    expect(tuple?.value).toEqual([1, 2]);
    expect(tuple?.value).not.toBe(findProjectedField(root, '/pair')?.value);
    expect(fields).not.toHaveBeenCalled();
    expect(current.children.find(({ pointer }) => pointer === '/pair')).toBe(tuple);
  } finally {
    fields.mockRestore();
  }
});
