// Proposition P1 of the amended slice 6 design: every lifetime live in the held view whose row holds
// no reading when the view starts, or is withdrawn, has its address among the rows that the
// directory's record rewrote below the predecessor's row count or that its withdrawal removed. The
// set `reopened` the design adds does not exist yet: this judge builds it from the two writers
// (CheckpointRows.record and CheckpointRows.__withdraw__), on K, S1 to S10 and N1 to N9.
import { describe, expect, it, vi } from 'vitest';

import { CheckpointRows } from '../../settle/solve/utils/projection/candidate/rows/CheckpointRows';
import { layoutDrafts } from '../../settle/solve/utils/view/layoutDrafts';
import { CheckpointReadings } from '../../settle/solve/utils/view/CheckpointReadings';
import { createCorpus } from './fixtures/corpus/createCorpus';
import { createOtherFamilyScenes } from './fixtures/fullWalk/createOtherFamilyScenes';
import { createViewScenes } from './fixtures/fullWalk/createViewScenes';
import { observeFullWalk } from './fixtures/fullWalk/observeFullWalk';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

/** A row reader, as the directory's private editor and its sealed versions provide one. */
type RowReader = { read(address: number): { reading?: { instance: number } } | undefined };

/** Addresses the writers dropped since the current Solve started, by directory. */
let reopened = new Set<number>();

const record = CheckpointRows.prototype.record;
CheckpointRows.prototype.record = function (...args) {
  const address = record.apply(this, args);
  const predecessor = this.predecessor;
  const rows: RowReader = Reflect.get(this, '__rows__');
  const row = rows.read(address);
  if (predecessor && address < predecessor.rowCount && row !== predecessor.rows.read(address) && !row?.reading)
    reopened.add(address);
  return address;
};

const withdraw: (this: CheckpointRows, address: number, previous: unknown) => void =
  Reflect.get(CheckpointRows.prototype, '__withdraw__');
Reflect.set(CheckpointRows.prototype, '__withdraw__', function (this: CheckpointRows, address: number, previous: unknown) {
  withdraw.call(this, address, previous);
  const rows: RowReader = Reflect.get(this, '__rows__');
  if (!rows.read(address)) reopened.add(address);
});

/** Scenes P1 names: K and S1 to S10, with N1 to N9. */
const scenes = [...createCorpus(), ...createOtherFamilyScenes([]), ...createViewScenes()];

/** Held lifetimes with a dropped row, and those of them the two writers did not name, over all scenes. */
const PRESENT = { dropped: 623, missed: [] };

describe('P1: the rows a Solve drops are the rows its writers rewrote or withdrew', () => {
  it('names every dropped row of K, S1 to S10 and N1 to N9', async () => {
    let dropped = 0;
    const missed: string[] = [];
    for (const scene of scenes) {
      const { differences } = await observeFullWalk(scene, {
        onViewStart: ({ input, solution }) => {
          const previous = input.canonicalBindings?.previous?.fields;
          const draft = layoutDrafts.get(solution)?.rows;
          const names = reopened;
          reopened = new Set();
          if (!(previous instanceof CheckpointReadings) || !draft) return;
          const rows: RowReader = Reflect.get(draft, '__rows__');
          for (const [instance, reading] of previous) {
            const address = previous.checkpoint.live.read(instance);
            if (address === undefined) continue;
            const row = rows.read(address);
            if (row?.reading?.instance === instance) continue;
            dropped++;
            if (!names.has(address)) missed.push(`${scene.name} ${reading.context.dataPath} at ${address}`);
          }
        },
      });
      expect(differences).toEqual([]);
    }
    expect({ dropped, missed }).toEqual(PRESENT);
  });
});
