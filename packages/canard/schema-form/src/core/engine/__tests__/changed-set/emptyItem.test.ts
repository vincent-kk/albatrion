// Design 4 section 5 scene i: the empty item. A fixed prefix of two strings loaded empty and
// written at /1; then a nullable item loaded absent inside the extent and narrowed by a gate. Each
// pins the committed source of /0 (or /list/0), the empty-item markers the commit installs and
// whether the item or its array is in the projector record of the operation's Solves.
import { expect, it, vi } from 'vitest';

import { mountForm } from './fixtures/corpus/mountForm';
import type { CorpusScene } from './fixtures/corpus/types';
import { writeAt } from './fixtures/corpus/writeAt';
import { engineProbe } from './fixtures/probe/engineProbe';
import { observeStages } from './fixtures/stages/observeStages';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));
await vi.hoisted(() => import('./fixtures/stages/installStageProbe'));

/**
 * Run a scene recording, per operation, the committed source and types at `item` and whether
 * `item` or `array` was in the projector record of any of its Solves.
 * @param scene - Scene to run
 * @param item - Pointer of the item
 * @param array - Pointer of its array
 * @returns Lines per operation, and the empty-item markers by step
 */
async function observeItem(scene: CorpusScene, item: string, array: string) {
  const lines: string[] = [];
  let recorded = new Set<string>();
  engineProbe.onSolve = ({ computed }) => {
    for (const pointer of computed)
      if (pointer === item || pointer === array) recorded.add(pointer);
  };
  engineProbe.onOperation = (state) => {
    let source;
    for (const candidate of state.sources.values())
      if (`/${candidate.path.join('/')}` === item) source = candidate;
    let types;
    for (const reading of state.baseline.fields.values())
      if (`/${reading.path.join('/')}` === item) types = reading.types;
    lines.push(
      `source ${!source ? 'none' : source.value === undefined ? 'absent' : JSON.stringify(source.value)}, types ${JSON.stringify(types ?? 'not live')}, recorded ${[...recorded].sort().join(' ') || 'none'}`,
    );
    recorded = new Set();
  };
  const { emptyItems } = await observeStages(scene);
  return { lines, emptyItems };
}

it('pins the empty first item of a two-string prefix loaded empty and written at /1', async () => {
  expect(
    await observeItem(
      {
        name: 'empty prefix item',
        mount: () =>
          mountForm(
            {
              type: 'object',
              properties: {
                list: {
                  type: 'array',
                  prefixItems: [{ type: 'string' }, { type: 'string' }],
                },
              },
            },
            { list: [] },
          ),
        steps: [writeAt('/list/1', 'b')],
      },
      '/list/0',
      '/list',
    ),
  ).toEqual({
    lines: [
      'source absent, types ["string"], recorded /list /list/0',
      'source null, types ["string"], recorded /list /list/0',
    ],
    emptyItems: ['1 /list/1 <- "b": /list/0'],
  });
});

it('pins a nullable item loaded absent inside the extent, then narrowed by a gate', async () => {
  expect(
    await observeItem(
      {
        name: 'narrowed nullable item',
        mount: () =>
          mountForm(
            {
              type: 'object',
              properties: {
                narrow: { type: 'boolean' },
                list: {
                  type: 'array',
                  prefixItems: [
                    {
                      type: ['string', 'null'],
                      allOf: [
                        {
                          controls: { active: '../../narrow' },
                          type: 'string',
                        },
                      ],
                    },
                    { type: 'string' },
                  ],
                },
              },
            },
            // eslint-disable-next-line no-sparse-arrays
            { narrow: false, list: [, 'b'] },
          ),
        steps: [writeAt('/narrow', true)],
      },
      '/list/0',
      '/list',
    ),
  ).toEqual({
    lines: [
      'source absent, types ["string","null"], recorded /list /list/0',
      'source null, types ["string"], recorded /list /list/0',
    ],
    emptyItems: ['1 /narrow <- true: /list/0'],
  });
});
