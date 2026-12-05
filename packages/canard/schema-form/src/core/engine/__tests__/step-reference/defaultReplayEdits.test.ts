import { expect, it } from 'vitest';

import { getDefaultReplays } from './fixtures/defaultReplay/getDefaultReplays';
import { readReplayWaitEdges } from './fixtures/defaultReplay/readReplayWaitEdges';
import { replayCorpus } from './fixtures/defaultReplay/replayCorpus';

it.each(replayCorpus.edits)('replays $name', async (row) => {
  const result = await getDefaultReplays(row.scene, row.name);
  if (!row.initial) {
    expect(result.outcomes).toHaveLength(5);
    expect(result.output).toStrictEqual({
      rows: ['a', 'c', 'front'].map((id) => ({ id, score: 1 })),
    });
    return;
  }
  const choices = result.frames.filter(({ stage }) => stage === 'choice');
  const initial = choices[0];
  const edited = choices.find(({ target }) =>
    ['X', 'A', 'B'].some((field) => field === target?.address.path?.[0]),
  );
  expect(initial?.target).toMatchObject({ address: { path: ['switch'] } });
  expect(readReplayWaitEdges(initial?.defaultDependencies)).toStrictEqual(row.initial);
  expect(readReplayWaitEdges(edited?.defaultDependencies)).toStrictEqual(row.edited);
  expect(edited?.target).toMatchObject({ address: { path: [row.first] } });
}, 60_000);
