import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { compareDefaultReplay } from './fixtures/defaultReplay/compareDefaultReplay';
import { eligibilityReplayScenes } from './fixtures/defaultReplay/eligibilityReplayScenes';
import { outputLayoutReplayScenes } from './fixtures/defaultReplay/outputLayoutReplayScenes';
import { outputPathReplayScenes } from './fixtures/defaultReplay/outputPathReplayScenes';

let replays: Promise<Awaited<ReturnType<typeof buildDefaultReplay>>[]> | undefined;
let hiddenAncestors = 0;

it.each([...outputPathReplayScenes, ...eligibilityReplayScenes, ...outputLayoutReplayScenes])('keeps selected outputs, parent output values and handed-out objects as the base does when %s', async (name, scene) => {
  const [frozen, current] = await (replays ??= Promise.all([
    buildDefaultReplay('frozen'),
    buildDefaultReplay('current', {
      capture: {
        borrow(local: unknown, output: unknown) {
          if (!Object.is(local, output)) hiddenAncestors++;
        },
      },
      transform(code, path) {
        if (!path.endsWith('/solve/utils/view/collectSolvedView.ts')) return code;
        const anchor = 'borrowedCount += liveEnd - live;';
        if (code.split(anchor).length !== 2) throw new Error('Missing borrowed visibility probe');
        return code.replace(anchor, `replayProbe.borrow(publishedReading?.localOutput, publishedReading?.output);\n${anchor}`);
      },
    }),
  ]));
  hiddenAncestors = 0;
  const expected = frozen(scene);
  const actual = current(scene);
  compareDefaultReplay(actual, expected, name);
  expect(actual.late).toEqual(expected.late);
  if (name === 'two levels of trimming enclose an omitted object')
    expect(hiddenAncestors).toBeGreaterThan(0);
}, 120_000);
