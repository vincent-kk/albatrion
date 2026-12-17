// sort-imports-ignore
import './fixtures/generalGraph/observeEquationGraph';

import { beforeEach, expect, it } from 'vitest';

import { generateCorpus } from '../../../../__tests__/differential-probe/corpus/generateCorpus';
import type { ProbeForm } from '../../../../__tests__/differential-probe/types';
import { graphObservation } from './fixtures/generalGraph/graphObservation';
import { gateCallForms } from './fixtures/generalSchedule/gateCallForms';
import { repeatedHolders, replay } from './fixtures/equationGraph.setup';

/** A fixed loop drives a later layout containing another formula occurrence. */
const growingLoop: ProbeForm = {
  name: 'derived array discovery beside a loop',
  schema: {
    type: 'object',
    properties: {
      limit: { type: 'number' },
      a: {
        type: 'number',
        controls: { derived: 'Math.min((../b ?? 0) + 1, ../limit)' },
      },
      b: { type: 'number', controls: { derived: '../a ?? 0' } },
      list: {
        type: 'array',
        items: { type: 'number', controls: { derived: '../../a' } },
        controls: { derived: '../limit > 1 ? [7] : []' },
      },
    },
  },
  data: { limit: 1, a: 1, b: 1, list: [] },
  operations: [
    { path: '/limit', value: 2 },
    { path: '/limit', value: 1 },
  ],
};

/** A derived item field reads a sibling at its own trailing position, which gives its equation a self-edge. */
const equalPositionTrailingRead: ProbeForm = {
  name: 'equal-position trailing read',
  schema: {
    type: 'object',
    properties: {
      list: {
        type: 'array',
        options: { omitTrailingEmpty: true },
        items: {
          type: 'object',
          properties: {
            v: { type: 'number' },
            w: { type: 'number', controls: { derived: '../v ?? 0' } },
          },
        },
      },
    },
  },
  data: { list: [{ v: 1 }] },
};

beforeEach(() => {
  Object.assign(graphObservation, {
    solves: 0,
    discoveryRestarts: 0,
    layouts: 0,
    selfEdges: 0,
    repeatedBindings: 0,
    failure: undefined,
    inspect: undefined,
    inspectIndex: undefined,
    reverseRegistration: false,
  });
});

it('matches ordered bindings, direct edges and condensation throughout Solve histories', () => {
  const forms = [
    ...generateCorpus(false),
    repeatedHolders,
    growingLoop,
    equalPositionTrailingRead,
    ...gateCallForms,
  ];
  for (const form of forms) replay(form);
  expect(graphObservation.solves).toBeGreaterThan(forms.length);
  expect(graphObservation.discoveryRestarts).toBeGreaterThan(0);
  expect(graphObservation.selfEdges).toBeGreaterThan(0);
  expect(graphObservation.repeatedBindings).toBeGreaterThan(0);
  console.info(
    'Graph corpus:',
    forms.length,
    'forms,',
    graphObservation.solves,
    'Solves,',
    graphObservation.layouts,
    'layouts',
  );
});
