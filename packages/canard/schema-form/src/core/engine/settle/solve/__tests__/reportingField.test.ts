import { expect, it, vi } from 'vitest';

import type { ProjectedField } from '../types/projectedField';
import { projectField } from '../utils/projection/projectField';
import { findReportingField } from '../utils/view/collectEquationEvaluations/findReportingField';
import { makeSolveInput } from './makeSolveInput';

/** Provide bound candidates at two named addresses. */
function bindReportingFields() {
  const input = makeSolveInput({
    type: 'object',
    properties: { target: { type: 'number' }, unrelated: { type: 'object' } },
  }, { target: 1, unrelated: {} });
  return projectField({
    input,
    expressions: new Map(),
    decisions: new Map(),
    computed: new Map(),
    tupleEvaluations: new Map(),
    arrayPositions: new Map(),
    recursivePositions: new Map(),
  }, input.blueprint.root, []);
}

it('reports the last live occurrence before any inactive occurrence at the same pointer', () => {
  const root = bindReportingFields();
  const live = root.children[0];
  const firstInactive: ProjectedField = { ...live, isLive: false, strategy: undefined };
  const lastLive: ProjectedField = { ...live };
  const lastInactive: ProjectedField = { ...firstInactive };
  expect(findReportingField({
    ...root,
    children: [firstInactive, live, lastLive, lastInactive],
  }, '/target')).toBe(lastLive);
  expect(findReportingField({
    ...root,
    children: [firstInactive, lastInactive],
  }, '/target')).toBe(firstInactive);
});

it('descends only reporting addresses in the public tree', () => {
  const root = bindReportingFields();
  const [target, unrelated] = root.children;
  const readUnrelated = vi.fn(() => []);
  const tree: ProjectedField = {
    ...root,
    isClosing: true,
    equationChildren: [],
    children: [target, { ...unrelated, get children() { return readUnrelated(); } }],
  };
  expect(findReportingField(tree, '/target')).toBe(target);
  expect(readUnrelated).not.toHaveBeenCalled();
});
