// sort-imports-ignore
import './fixtures/generalSchedule/installScheduleObserver';

import { expect, it } from 'vitest';

import { generateCorpus } from '../../../__tests__/differential-probe/corpus/generateCorpus';
import type { ProbeForm } from '../../../__tests__/differential-probe/types';
import { terminalChildOpening } from '../../../__tests__/step-reference/engine-readings/fixtures/strategy/terminalChildOpening';
import { changingReturnEdge } from './fixtures/generalSchedule/changingReturnEdge';
import { createDiscoveryRing } from './fixtures/generalSchedule/createDiscoveryRing';
import { replaySchedule } from './fixtures/generalSchedule/replaySchedule';

/** Two solutions are stable, and each Solve must choose the canonical one. */
const mutuallyGating: ProbeForm = {
  name: 'two stable answers and an unrelated write',
  schema: {
    type: 'object',
    properties: {
      a: { type: 'number', controls: { active: '../b !== 1' } },
      b: { type: 'number', controls: { active: '../a !== 1' } },
      other: { type: 'number' },
    },
  },
  data: { a: 1, b: 1, other: 0 },
  operations: [
    { path: '/other', value: 9 },
    {
      kind: 'batch',
      writes: [
        { path: '', value: { a: 0, b: 1, other: 0 } },
        { path: '', value: { a: 1, b: 1, other: 0 } },
      ],
    },
  ],
};

it('matches the frozen schedule at every discovered layout and commit', () => {
  const forms = [
    ...generateCorpus(true),
    mutuallyGating,
    createDiscoveryRing(20),
    createDiscoveryRing(33),
    changingReturnEdge,
    terminalChildOpening,
  ];
  let solves = 0;
  let layouts = 0;
  for (const form of forms) {
    const general = replaySchedule(form, 'frozen');
    const full = replaySchedule(form, 'full');
    const current = replaySchedule(form, 'retained');
    expect(full, form.name + ' with full marking').toEqual(general);
    expect(current, form.name).toEqual(general);
    solves += current.solves;
    layouts += current.layouts.length;
  }
  expect(solves).toBeGreaterThan(forms.length);
  expect(layouts).toBeGreaterThan(solves);
  console.info('Schedule corpus:', forms.length, 'forms,', solves, 'Solves,', layouts, 'layouts');
});
