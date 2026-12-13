// sort-imports-ignore
import './fixtures/generalProjection/observeProjection';

import { expect, it } from 'vitest';

import { generateCorpus } from '../../../__tests__/differential-probe/corpus/generateCorpus';
import type { ProbeForm } from '../../../__tests__/differential-probe/types';
import { shapeCoverage } from './fixtures/generalSchedule/shapeCoverage';
import { gateCallForms } from './fixtures/generalSchedule/gateCallForms';
import { replay } from './fixtures/projectionEquivalence.setup';

/** Repeated positional holders and deferred children in a fixed layout. */
const recursiveHolders: ProbeForm = {
  name: 'recursive holders with formulas at repeated positions',
  schema: {
    type: 'object',
    properties: {
      tree: { $ref: '#/$defs/branch' },
    },
    $defs: {
      branch: {
        type: 'object',
        properties: {
          seed: { type: 'number' },
          own: { type: 'number', controls: { derived: '../seed + 1' } },
          children: { type: 'array', items: { $ref: '#/$defs/branch' } },
        },
      },
    },
  },
  data: { tree: { seed: 1, children: [{ seed: 2 }, { seed: 3 }] } },
  operations: [
    { path: '/tree/children/1/seed', value: 4 },
    { kind: 'insert', path: '/tree/children', index: 0, value: { seed: 5 } },
    { kind: 'remove', path: '/tree/children', index: 0 },
    { path: '/tree', value: { seed: 6 } },
  ],
};

it.each([false, true])('matches general projection at every equation read in the generated and recursive corpus in reverse order %s', (reverse) => {
  const forms = [
    ...generateCorpus(true),
    recursiveHolders,
    ...shapeCoverage.map(({ form }) => form),
    ...gateCallForms,
  ];
  let solves = 0;
  let reads = 0;
  for (const form of forms) {
    const general = replay(form, true, 'early', undefined, reverse);
    const actual = replay(form, false, 'early', undefined, reverse);
    expect(actual, form.name).toEqual(general);
    expect(replay(form, false, 'late', undefined, reverse), form.name + ' sparse completion').toEqual(
      replay(form, true, 'late', undefined, reverse),
    );
    solves += actual.solves;
    reads += actual.readings.length;
  }
  expect(solves).toBeGreaterThan(forms.length);
  expect(reads).toBeGreaterThan(solves);
  console.info(
    'Projection corpus:',
    forms.length,
    'forms,',
    solves,
    'Solves,',
    reads,
    'reads',
  );
});
