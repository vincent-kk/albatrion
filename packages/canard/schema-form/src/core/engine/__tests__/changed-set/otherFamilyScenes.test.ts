// Scenes S1 to S10 of the other family's refutation, with judge W's comparison and the premise pin
// running in each, plus the facts the amended design asks the builder to record: the row directory's
// dropped rows against the journal (R1, P1), the journal's departed part in Solves of several
// layouts (P6), and a mode-change scene (P13). Every value is the present code's.
import { describe, expect, it, vi } from 'vitest';

import { WriteOption } from '../../types/value';
import { CheckpointRows } from '../../settle/solve/utils/projection/candidate/rows/CheckpointRows';
import { createCorpus } from './fixtures/corpus/createCorpus';
import { mountForm } from './fixtures/corpus/mountForm';
import type { CorpusScene } from './fixtures/corpus/types';
import { writeAt } from './fixtures/corpus/writeAt';
import { createOtherFamilyScenes } from './fixtures/fullWalk/createOtherFamilyScenes';
import { createFindingScenes } from './fixtures/fullWalk/createFindingScenes';
import { createViewScenes } from './fixtures/fullWalk/createViewScenes';
import { OTHER_FAMILY_FACTS } from './fixtures/fullWalk/otherFamilyPins';
import { observeCandidates } from './fixtures/fullWalk/observeCandidates';
import { readDepartures, readDroppedRows } from './fixtures/fullWalk/observeDirectory';
import { observeFullWalk } from './fixtures/fullWalk/observeFullWalk';
import { dumpObserved, observeSceneFacts } from './fixtures/fullWalk/observeSceneFacts';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

/** Pointers whose facts each scene reads. */
const POINTERS: Readonly<Record<string, readonly string[]>> = {
  S1: ['/box', '/box/f'],
  S2: ['/list', '/list/0', '/list/1'],
  S3: ['/host', '/host/f', '/host/other'],
  S4: ['/list', '/list/0', '/list/1', '/list/2'],
  S4b: ['/grows', '/shrinks', '/shrinks/1', '/shrinks/2'],
  S5: ['/d', '/d/a', '/copy'],
  S6: ['/list/0', '/list/1', '/list/0/v', '/list/1/v', '/tail'],
  S7: ['/o', '/o/a', '/o/b'],
  S8: ['/off', '/off/inner', '/off/inner/z', '/off/w', '/u'],
  S9: ['/f'],
  S10: ['/x', '/x/0'],
};

/** Layouts per Solve: one plus the directory closes that publish no readings. */
let unpublishedCloses = 0;
const finishCoordinates = CheckpointRows.prototype.finishCoordinates;
CheckpointRows.prototype.finishCoordinates = function (publishesReadings = true) {
  if (!publishesReadings) unpublishedCloses++;
  return finishCoordinates.call(this, publishesReadings);
};

const findings = createFindingScenes();

/** The mode-change scene of proposition P13: automatic writes off, then on again. */
const modeChange: CorpusScene = {
  name: 'P13 automatic writes off, then on',
  mount: () =>
    mountForm(
      {
        type: 'object',
        properties: {
          src: { type: 'number' },
          d: { type: 'number', controls: { derived: '../src + 1' } },
        },
      },
      { src: 1 },
    ),
  steps: [
    writeAt('/src', 2, WriteOption.DisableAutomaticWrites),
    writeAt('/src', 3, WriteOption.EnableAutomaticWrites),
    writeAt('/src', 4),
  ],
};

describe('the other family scenes S1 to S10 on the present code', () => {
  const log: unknown[] = [];
  it.each(createOtherFamilyScenes(log).map((scene) => [scene.name, scene] as const))(
    '%s',
    async (name, scene) => {
      const label = name.slice(0, name.indexOf(' '));
      const extra: Record<string, string[]> = {};
      let dropped: string[] = [];
      unpublishedCloses = 0;
      log.length = 0;
      const { facts, differences } = await observeSceneFacts(scene, POINTERS[label], {
        inspect: (call, solve) => {
          extra[solve] = [
            `layouts ${unpublishedCloses + 1}`,
            `flag calls ${JSON.stringify(log.splice(0))}`,
            ...call.product!.flagEvaluations.filter(({ error }) => error).map(({ declaration }) => `flag error ${declaration}`),
            ...call.solution.outcomes.filter((outcome) => 'error' in outcome && outcome.error).map(() => 'equation error'),
            ...dropped,
            ...readDepartures(call),
          ];
          unpublishedCloses = 0;
        },
        onViewStart: (call) => {
          dropped = readDroppedRows(call);
        },
      });
      const { outside } = await observeCandidates(scene);
      const observed = { facts, extra, outside };
      dumpObserved(label, observed);
      expect(differences).toEqual([]);
      expect(observed).toEqual(OTHER_FAMILY_FACTS[label]);
    },
  );
});

describe('premise pin on the slice 6 scenes and the mode change', () => {
  it('lists the changes outside the candidate set on N1 to N9, M3 and P13', async () => {
    const outside: string[] = [];
    for (const scene of [...createViewScenes(), findings.M3, modeChange]) {
      const observation = await observeCandidates(scene);
      expect(observation.differences).toEqual([]);
      outside.push(...observation.outside.map((line) => `${scene.name}: ${line}`));
    }
    dumpObserved('premise', outside);
    expect(outside).toEqual(OTHER_FAMILY_FACTS.premise);
  });
});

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

describe('refutations of the slice 6 design on the present code', () => {
  const log: unknown[] = [];
  const scenes = Object.fromEntries(
    createOtherFamilyScenes(log).map((scene) => [scene.name.slice(0, scene.name.indexOf(' ')), scene]),
  );

  it('refutes the slice 6 design: a not live occurrence takes a new lifetime in a Solve no candidate names it in (M3, S8)', async () => {
    expect((await observeCandidates(findings.M3)).outside).toEqual([
      '1 /o/a <- 5 solve 1 /o/b created advance',
      '2 /o/a <- 6 solve 1 /o/b created advance',
    ]);
    expect((await observeCandidates(scenes.S8)).outside).toEqual([
      '1 /u <- "1" solve 1 /off created advance',
      '1 /u <- "1" solve 1 /off/inner created advance',
      '1 /u <- "1" solve 1 /off/inner/z created advance',
      '1 /u <- "1" solve 1 /off/w created advance',
    ]);
  });

  it('refutes the slice 6 design: a context change alters the flags of an occurrence outside V0 and every S-visit (S3); only step 9 reaches it', async () => {
    expect((await observeCandidates(scenes.S3)).outside).toEqual([
      '2 context { shown: false } solve 1 /host/f reading changed: flags',
    ]);
  });

  it('refutes the slice 6 design: in a Solve of two layouts the journal names no departed lifetime (S4b, P6)', async () => {
    const lines: string[] = [];
    unpublishedCloses = 0;
    await observeFullWalk(scenes.S4b, {
      inspect: (call, label) => {
        const layouts = unpublishedCloses + 1;
        unpublishedCloses = 0;
        for (const line of readDepartures(call)) lines.push(`${label} layouts ${layouts}: ${line}`);
      },
    });
    expect(lines).toEqual([
      '1 /n <- 2 solve 1 layouts 2: /shrinks/1 departed, named false',
      '1 /n <- 2 solve 1 layouts 2: /shrinks/2 departed, named false',
      '2 /n <- 0 solve 1 layouts 2: /grows/1 departed, named false',
      '2 /n <- 0 solve 1 layouts 2: /grows/2 departed, named false',
    ]);
  });
});
