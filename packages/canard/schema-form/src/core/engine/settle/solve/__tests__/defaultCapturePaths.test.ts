import { expect, it } from 'vitest';

import { projectField } from '../utils/projection/projectField';
import { captureDefaultProjection } from '../utils/view/captureDefaultProjection';
import { makeSolveInput } from './makeSolveInput';

/** Lay out a candidate, a protected formula and a field with no default work. */
function projectCandidates() {
  const input = makeSolveInput({
    type: 'object',
    properties: {
      scope: {
        type: 'object',
        properties: {
          candidate: { type: 'number', default: 1 },
          protected: { type: 'number', controls: { derived: '1' } },
          unused: { type: 'string' },
        },
      },
    },
  }, { scope: {} });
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

it('captures default candidates along their public ancestor paths', () => {
  const root = projectCandidates();
  const ordinary = captureDefaultProjection(root, undefined);
  expect(ordinary?.children[0]?.children.map(({ pointer }) => pointer)).toEqual([
    '/scope/candidate',
  ]);
});

it('captures load-protected formulas beside ordinary defaults in authored order', () => {
  const root = projectCandidates();
  const protectedCapture = captureDefaultProjection(root, {
    scopes: [['scope']],
    anchors: [],
  });
  expect(protectedCapture?.children[0]?.children.map(({ pointer }) => pointer)).toEqual([
    '/scope/candidate',
    '/scope/protected',
  ]);
  expect(protectedCapture?.children[0]?.children[1].hasSelectedFormula).toBe(true);
});
