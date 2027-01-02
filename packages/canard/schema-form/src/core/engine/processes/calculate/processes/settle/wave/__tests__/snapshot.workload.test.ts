import { beforeAll, describe, expect, it, vi } from 'vitest';

import { divideForms } from '@/schema-form/core/engine/__tests__/fixtures/divideForms';
import { judgeModelAnswer } from '@/schema-form/core/engine/__tests__/fixtures/judgeModelAnswer';
import {
  readBoundaryAnswers,
  readModelAnswers,
} from '@/schema-form/core/engine/__tests__/fixtures/modelAnswers';
import { takeTableShare } from '@/schema-form/core/engine/__tests__/fixtures/takeTableShare';

import { SNAPSHOT_COLUMNS } from '../../../../structures/state/constants/snapshotColumns';
import type { State } from '../../../../structures/state/types/state';
import {
  type ReadArguments,
  listSleepingReaders,
  readSnapshotArguments,
} from './fixtures/listSleepingReaders';

const seen = vi.hoisted(() => ({
  found: [] as string[],
  covered: new Map() as ReadArguments,
  isPublishing: false,
  moves: 0,
  covers: 0,
  compared: 0,
}));

/** An input that is undone moves the snapshot too, back to a form whose rules have read it already. */
vi.mock('../utils/publish/publishWave', async (importOriginal) => {
  const { publishWave } =
    await importOriginal<typeof import('../utils/publish/publishWave')>();
  return {
    publishWave: (state: State): void => {
      seen.isPublishing = true;
      try {
        publishWave(state);
      } finally {
        seen.isPublishing = false;
      }
    },
  };
});
vi.mock('../../utils/snapshot/advanceSnapshot', async (importOriginal) => {
  const { advanceSnapshot } =
    await importOriginal<
      typeof import('../../utils/snapshot/advanceSnapshot')
    >();
  return {
    advanceSnapshot: (state: State): void => {
      // The engine undoes an input that throws, so an error of the judge has to be kept here.
      try {
        const last = readSnapshotArguments(state);
        for (const read of seen.isPublishing ? [last, seen.covered] : [])
          seen.found.push(...listSleepingReaders(state, read));
        seen.covered = new Map();
        advanceSnapshot(state);
        seen.found.push(...listApart(state));
        seen.compared += last.size;
        seen.moves++;
      } catch (error) {
        seen.found.push('the judge failed: ' + String(error));
        throw error;
      }
    },
  };
});
vi.mock('../utils/snapshot/restoreSnapshot', async (importOriginal) => {
  const { restoreSnapshot } =
    await importOriginal<typeof import('../utils/snapshot/restoreSnapshot')>();
  return {
    restoreSnapshot: (state: State): void => {
      // The conditions of the first step read the snapshot with its cover on; the publication that takes it off asks them.
      if (state.work.coveredEntries.size > 0) {
        seen.covered = readSnapshotArguments(state);
        seen.covers++;
      }
      restoreSnapshot(state);
    },
  };
});

/** List the places where the snapshot still differs from the form it follows. */
function listApart(state: State): string[] {
  return SNAPSHOT_COLUMNS.flatMap((name) =>
    state.live.flatMap((_, id) =>
      Object.is(state.snapshot[name][id], state[name][id])
        ? []
        : [
            'snapshot ' +
              name +
              ' of ' +
              state.template[id]!.pointer[state.local[id]!],
          ],
    ),
  );
}

/** The random forms, and those written for one boundary each. */
const TABLES = [
  ['random', readModelAnswers()],
  ['boundary', takeTableShare(readBoundaryAnswers())],
] as const;

describe.each(TABLES)('the %s forms', (_, answers) => {
  const { parts, names, judged } = divideForms(answers);

  beforeAll(() => {
    seen.moves = seen.covers = seen.compared = 0;
  });

  it.each(parts)(
    'let the snapshot follow them everywhere, and ask every rule whose argument changed, from %s on',
    (_first, part) => {
      const different: Record<string, readonly string[]> = {};
      for (const answer of part) {
        const { moves } = seen;
        seen.found.length = 0;
        const verdict = judgeModelAnswer(answer);
        if (verdict.kind === 'refused') continue;
        // A form that an error stops as it opens moves nothing. Whether it may be stopped is the question of the table's own test.
        const isStopped = verdict.kind === 'different' && !!verdict.error;
        if (seen.moves === moves && isStopped) continue;
        if (seen.moves === moves) seen.found.push('the judge was not called');
        if (seen.found.length)
          different[answer.name] = [...new Set(seen.found)];
      }
      expect(different).toEqual({});
    },
  );

  /** Counted by the tests above, so it holds only when all of them run. */
  it('are all judged, each once, with enough to compare', () => {
    expect(judged).toEqual(names);
    // A judge that finds nothing to compare has judged nothing. One part may hold few conditions, so all are counted.
    expect(Math.min(seen.moves, seen.covers, seen.compared)).toBeGreaterThan(
      1000,
    );
  });
});
