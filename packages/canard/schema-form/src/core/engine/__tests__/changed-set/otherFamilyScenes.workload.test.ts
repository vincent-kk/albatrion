// Scenes S1 to S10 of the other family's refutation, with judge W's comparison and the premise pin
// running in each, plus the facts the amended design asks the builder to record: the row directory's
// dropped rows against the journal (R1, P1), the journal's departed part in Solves of several
// layouts (P6), and a mode-change scene (P13). Every value is the present code's.
import { describe, expect, it, vi } from 'vitest';

import { CheckpointRows } from '../../settle/solve/utils/projection/candidate/rows/CheckpointRows';
import { createCorpus } from './fixtures/corpus/createCorpus';
import { OTHER_FAMILY_FACTS } from './fixtures/fullWalk/otherFamilyPins';
import { readDepartures, readDroppedRows } from './fixtures/fullWalk/observeDirectory';
import { observeFullWalk } from './fixtures/fullWalk/observeFullWalk';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { finishCoordinates } from './fixtures/otherFamilyScenes.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

/** Layouts per Solve: one plus the directory closes that publish no readings. */
let unpublishedCloses = 0;
CheckpointRows.prototype.finishCoordinates = function (publishesReadings = true) {
  if (!publishesReadings) unpublishedCloses++;
  return finishCoordinates.call(this, publishesReadings);
};

describe('R1 and P6 on K: rows the directory drops against what the journal names', () => {
  it('lists every dropped row and every departure of K with the journal entry it has', async () => {
    const lines: string[] = [];
    for (const scene of createCorpus()) {
      let dropped: string[] = [];
      unpublishedCloses = 0;
      const { differences } = await observeFullWalk(scene, {
        onViewStart: (call) => {
          dropped = readDroppedRows(call);
        },
        inspect: (call, label) => {
          const layouts = unpublishedCloses + 1;
          unpublishedCloses = 0;
          for (const line of [...dropped, ...readDepartures(call)])
            lines.push(`${scene.name} ${label} layouts ${layouts}: ${line}`);
        },
      });
      expect(differences).toEqual([]);
    }
    dumpObserved('R1', lines);
    expect(lines).toEqual(OTHER_FAMILY_FACTS.R1);
  });
});
