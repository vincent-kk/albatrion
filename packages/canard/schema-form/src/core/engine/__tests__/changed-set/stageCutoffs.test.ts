// Design 4 section 5 scenes k and l, read from one run of corpus K with the stage mocks.
// k, the default cutoff: every Solve from which selectDefault returns a candidate has a load
// scope or a live instance outside the baseline at entry. l: the scenes where a departure setting
// writes a source, so retainDepartureContainers passes its first line.
import { expect, it, vi } from 'vitest';

import { createCorpus } from './fixtures/corpus/createCorpus';
import { mountForm } from './fixtures/corpus/mountForm';
import { writeAt } from './fixtures/corpus/writeAt';
import {
  type StageObservation,
  observeStages,
} from './fixtures/stages/observeStages';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));
await vi.hoisted(() => import('./fixtures/stages/installStageProbe'));

const corpus = createCorpus();
let observed: Promise<Map<string, StageObservation>> | undefined;

/** Run the corpus once; both tests read the same observations. */
const observeCorpus = () =>
  (observed ??= (async () => {
    const observations = new Map<string, StageObservation>();
    for (const scene of corpus)
      observations.set(scene.name, await observeStages(scene));
    return observations;
  })());

it('finds a load scope or an entered instance behind every selected default (scene k)', async () => {
  const selected: string[] = [];
  const outside: string[] = [];
  for (const [name, { defaults }] of await observeCorpus())
    for (const line of defaults) {
      selected.push(`${name} ${line}`);
      if (line.endsWith('load false entered false'))
        outside.push(`${name} ${line}`);
    }
  expect(outside).toEqual([]);
  // 64 load fills of scale load-defaults and one fill outside a load, at an entered instance.
  expect({
    selected: selected.length,
    outsideLoad: selected.filter((line) => line.includes('load false')),
  }).toEqual({
    selected: 65,
    outsideLoad: [
      'facts x7 the gate on the defaulted child 1 /p/x <- 1: ["p","z"] load false entered true',
    ],
  });
});

it('lists the scenes where a departure setting writes a source (scene l)', async () => {
  const writes: string[] = [];
  for (const [name, { departureWrites }] of await observeCorpus())
    for (const line of departureWrites) writes.push(`${name} ${line}`);
  // No departure setting of corpus K writes a source, so the scan never runs there.
  expect(writes).toEqual([]);
});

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
