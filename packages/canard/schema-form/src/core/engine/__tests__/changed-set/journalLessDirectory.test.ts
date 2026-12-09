// A Solve whose directory carries no journal holds nothing: `collectSolvedView` reads the journal
// from the directory it closes, so the view cannot show any consumed fact unchanged and visits every
// occurrence, and the close asks every lifetime of the opened directory (the no-hold disjunct).
// Product code always hands the journal on; this test removes it from every directory by overriding
// the `journal` getter, and judge W compares every Solve with the frozen full walk. The scenes write
// unrelated fields (a held view would keep their results) and gate a field off (a departure).
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { CheckpointRows } from '../../settle/solve/utils/projection/candidate/rows/CheckpointRows';
import { mountForm } from './fixtures/corpus/mountForm';
import { writeAt } from './fixtures/corpus/writeAt';
import { observeFullWalk } from './fixtures/fullWalk/observeFullWalk';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

const journalGetter = Object.getOwnPropertyDescriptor(CheckpointRows.prototype, 'journal');

beforeAll(() => {
  Object.defineProperty(CheckpointRows.prototype, 'journal', { configurable: true, get: () => undefined });
});

afterAll(() => {
  if (journalGetter) Object.defineProperty(CheckpointRows.prototype, 'journal', journalGetter);
});

describe('a directory without a journal holds nothing', () => {
  it('unrelated writes and a gate turned off and on: every Solve equals the full walk', async () => {
    const departed: string[] = [];
    const { differences, views } = await observeFullWalk(
      {
        name: 'journal-less directory',
        mount: () =>
          mountForm(
            {
              type: 'object',
              properties: {
                on: { type: 'boolean' },
                u: { type: 'string' },
                g: { type: 'object', properties: { k: { type: 'string' } }, controls: { active: '../on' } },
              },
            },
            { on: true, u: '', g: { k: 'k' } },
          ),
        steps: [writeAt('/u', 'a'), writeAt('/on', false), writeAt('/u', 'b'), writeAt('/on', true)],
      },
      {
        inspect: (call, label) => {
          const previous = call.input.canonicalBindings?.previous?.fields;
          for (const [instance] of previous ?? [])
            if (!call.product!.view.fields.has(instance)) departed.push(`${label} #${instance}`);
        },
      },
    );
    expect(views).toBe(5);
    expect(differences).toEqual([]);
    expect(departed).toEqual(['2 /on <- false solve 1 #3', '2 /on <- false solve 1 #4']);
  });
});
