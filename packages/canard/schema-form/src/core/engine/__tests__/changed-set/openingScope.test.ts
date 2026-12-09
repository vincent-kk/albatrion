// Design 4 section 5 scene j: an opening in the middle of a form. A host between two plain
// fields closes to terminal and reopens; the Solve of the reopening pins the keys of
// view.loadTypes and the readers its layouts seed (a count, or "every" when the journals give up).
import { expect, it, vi } from 'vitest';

import { mountForm } from './fixtures/corpus/mountForm';
import { writeAt } from './fixtures/corpus/writeAt';
import { engineProbe } from './fixtures/probe/engineProbe';
import { observeStages } from './fixtures/stages/observeStages';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));
await vi.hoisted(() => import('./fixtures/stages/installStageProbe'));

it('pins loadTypes and the seeded readers when a host in the middle reopens', async () => {
  const loadTypes: string[] = [];
  let step = 0;
  engineProbe.onOperationStart = () => {
    step++;
  };
  engineProbe.onSolve = ({ result }) => {
    if (result.kind !== 'solved') return;
    loadTypes.push(
      `operation ${step}: ${result.view.loadTypes ? [...result.view.loadTypes.keys()].join(' ') || 'empty' : 'absent'}`,
    );
  };
  const { seeds } = await observeStages({
    name: 'opening in the middle',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            a: { type: 'string' },
            on: { type: 'boolean' },
            c: {
              type: 'object',
              properties: {
                k: { type: 'string' },
                d: { type: 'string', controls: { derived: '../k + "!"' } },
              },
              allOf: [
                { controls: { active: '../on' }, options: { terminal: true } },
              ],
            },
            z: { type: 'string', controls: { derived: '../a + "?"' } },
          },
        },
        { a: 'a', on: true, c: { k: 'x' } },
      ),
    steps: [writeAt('/on', false), writeAt('/a', 'b')],
  });
  // Operation 1 is the load, 2 reopens /c, 3 writes /a. In the reopening Solve loadTypes holds
  // /z, walked after the opening host, beside the host's own subtree (design 4 sentence 7).
  expect({ loadTypes, seeds }).toEqual({
    loadTypes: [
      'operation 1:  /a /on /c /z',
      'operation 2: /c /c/k /c/d /z',
      'operation 3: absent',
    ],
    seeds: ['1 /on <- false: 3', '2 /a <- "b": 2'],
  });
});
