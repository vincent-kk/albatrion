// Design 4 section 5 scenes k and l, read from one run of corpus K with the stage mocks.
// k, the default cutoff: every Solve from which selectDefault returns a candidate has a load
// scope or a live instance outside the baseline at entry. l: the scenes where a departure setting
// writes a source, so retainDepartureContainers passes its first line.
import { expect, it, vi } from 'vitest';

import { mountForm } from './fixtures/corpus/mountForm';
import { writeAt } from './fixtures/corpus/writeAt';
import { observeStages } from './fixtures/stages/observeStages';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));
await vi.hoisted(() => import('./fixtures/stages/installStageProbe'));

it('sees a departure that writes a source when a setting clears one', async () => {
  const { departureWrites } = await observeStages({
    name: 'departure clears its source',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            on: { type: 'boolean' },
            a: {
              type: 'string',
              controls: { active: '../on', unsetOnInactive: true },
            },
          },
        },
        { on: true, a: 'x' },
      ),
    steps: [writeAt('/on', false)],
  });
  expect(departureWrites).toEqual(['1 /on <- false: 1']);
});
