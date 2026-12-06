import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { compareDefaultReplay } from './fixtures/defaultReplay/compareDefaultReplay';
import { seed85FirstMountReplay } from './fixtures/defaultReplay/generatedJudge/differences/seed85FirstMountReplay';
import { readGeneratedReplayChecks } from './fixtures/defaultReplay/generatedJudge/readGeneratedReplayChecks';
import { readGeneratedReplayDifferences } from './fixtures/defaultReplay/generatedJudge/readGeneratedReplayDifferences';

// Delete this record and its fixture when this branch joins the unit branch that releases internal alias numbering.
it('records only the internal frozen alias numbering difference on the reduced first mount of Round 2 seed 85', async () => {
  const [current, frozen] = await Promise.all([
    buildDefaultReplay('current', undefined, undefined, true),
    buildDefaultReplay('frozen', undefined, undefined, true),
  ]);
  const actual = current(seed85FirstMountReplay);
  const expected = frozen(seed85FirstMountReplay);
  const checks = readGeneratedReplayChecks(() => compareDefaultReplay(actual, expected, 'frozen', true));
  expect([...new Set(checks.map(({ channel }) => channel))]).toStrictEqual(['frozen · alias']);
  expect(readGeneratedReplayDifferences(checks, true)).toStrictEqual([
    { channel: 'frozen · alias', path: '/3/3/8/3/1', actual: 13, expected: 20 },
  ]);
}, 100_000);
