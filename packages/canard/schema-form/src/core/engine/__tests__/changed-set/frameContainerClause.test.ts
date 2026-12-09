// The frame rule's container clause (readFrameReach: `output` or `localOutput` a container on one
// side only) against judge W. In the scene an array's output turns from a container to undefined
// while the journal does not name its first item: the clause alone reaches that item, so the item
// publishes the output a full walk computes instead of keeping its held one.
import { describe, expect, it, vi } from 'vitest';

import { mountForm } from './fixtures/corpus/mountForm';
import type { CorpusScene } from './fixtures/corpus/types';
import { writeAt } from './fixtures/corpus/writeAt';
import { observeFullWalk } from './fixtures/fullWalk/observeFullWalk';
import { readPointer } from './fixtures/journal/observeJournal';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

const trimmedArray = {
  type: 'object',
  properties: {
    arr: {
      type: 'array',
      options: { omitTrailingEmpty: true },
      items: { type: ['string', 'null'] },
    },
  },
} as const;

const scene: CorpusScene = {
  name: 'K1 a trimmed array empties while its first item is not named',
  mount: () => mountForm(trimmedArray, { arr: [null, 'x'] }),
  steps: [writeAt('/arr/1', null)],
};

describe('the frame rule\'s container clause', () => {
  it('K1: /arr/0 publishes the full walk\'s output when /arr stops being a container', async () => {
    const outputs: string[] = [];
    const { differences } = await observeFullWalk(scene, {
      inspect: (call, label) => {
        for (const reading of call.product!.view.fields.values())
          if (readPointer(reading) === '/arr/0')
            outputs.push(`${label} output ${JSON.stringify(reading.output) ?? 'undefined'}`);
      },
    });
    expect(differences).toEqual([]);
    expect(outputs).toEqual(['load solve 1 output null', '1 /arr/1 <- null solve 1 output undefined']);
  });
});
