import { expect, it } from 'vitest';

import {
  createDefaultScenario,
  defaultScenarios,
} from '../scale-table/fixtures/scenarios/defaultScenarios';
import { getDefaultReplays } from './fixtures/defaultReplay/getDefaultReplays';
import {
  createRefusedDefaultReplay,
  failedSolveReplay,
  protectedExtentReplay,
  withdrawingGateReplay,
} from './fixtures/defaultReplay/specialDefaultReplays';

for (const scenario of defaultScenarios) {
  if (scenario === 'leaf-write') continue;
  it(`replays every default decision for ${scenario}`, async () => {
    for (const size of [8, 64]) {
      const input = createDefaultScenario(scenario, size);
      if (!input) throw new Error(`Unsupported replay depth: ${size}`);
      const disableAutomaticWrites = scenario === 'automatic-off';
      const replay = await getDefaultReplays(
        {
          schema: input.schema,
          value: {},
          disableAutomaticWrites,
        },
        `${scenario} · ${size}`,
      );
      const containerBirth =
        scenario === 'shared-gate' ||
        scenario === 'container' ||
        scenario === 'array-length' ||
        scenario === 'deep';
      const fillCount = disableAutomaticWrites
        ? 0
        : size + Number(containerBirth);
      const choices = replay.frames.filter(
        ({ stage }) =>
          stage === (disableAutomaticWrites ? 'suppressed-choice' : 'choice'),
      );
      expect(
        replay.frames.filter(({ stage }) => stage === 'fill'),
      ).toHaveLength(fillCount);
      expect(choices).toHaveLength(
        (disableAutomaticWrites ? size : fillCount) + 1,
      );
      expect(choices.at(-1)).toMatchObject({ target: undefined });
      expect(replay.output).toEqual(input.expected);
      expect(replay.reports).toEqual([]);
      console.info(
        'DEFAULT_REPLAY',
        JSON.stringify({
          scenario,
          size,
          fills: fillCount,
          choices: choices.length,
        }),
      );
    }
  }, 30_000);
}

it('replays a gate withdrawn by an earlier default in the same load', async () => {
  const replay = await getDefaultReplays(
    withdrawingGateReplay,
    'withdrawing gate',
  );
  const choices = replay.frames.filter(({ stage }) => stage === 'choice');
  expect(choices.map(({ target }) => target)).toMatchObject([
    { address: { path: ['trigger'] } },
    undefined,
  ]);
  expect(choices[0].order).toMatchObject({
    readings: expect.arrayContaining([
      expect.arrayContaining([['body', 'child']]),
    ]),
  });
  expect(choices[1].order).toMatchObject({
    readings: expect.not.arrayContaining([
      expect.arrayContaining([['body', 'child']]),
    ]),
  });
  expect(replay.output).toEqual({ trigger: true });
}, 30_000);

it('replays fills without extending the protected recursive lists', async () => {
  const replay = await getDefaultReplays(
    protectedExtentReplay,
    'protected recursive extent',
  );
  expect(replay.frames.filter(({ stage }) => stage === 'fill')).toHaveLength(2);
  expect(
    replay.frames.filter(({ stage }) => stage === 'choice').at(-1),
  ).toMatchObject({ target: undefined });
  expect(replay.output).toEqual({
    list: [2, 9],
    children: [{ list: [2, 9], children: [] }],
  });
}, 30_000);

it('replays a failed Solve and the restoration of the first checkpoint', async () => {
  const replay = await getDefaultReplays(failedSolveReplay, 'failed Solve');
  expect(replay.frames.map(({ stage }) => stage)).toEqual([
    'choice',
    'fill',
    'failed-solve',
    'commit',
  ]);
  expect(replay.frames[0].target).toMatchObject({ address: { path: ['go'] } });
  expect(replay.frames.at(-1)?.order).toMatchObject({
    checkpoint: 'firstSolved',
    restoredFirst: true,
  });
  expect(replay.reports).toHaveLength(1);
  expect(replay.thrown).toBeDefined();
  expect(replay.output).toEqual({ p: 42, copy: 42 });
}, 30_000);

it('replays a refused default through the final absent choice and its report', async () => {
  const replay = await getDefaultReplays(
    createRefusedDefaultReplay(),
    'refused default',
  );
  expect(replay.frames.filter(({ stage }) => stage === 'fill')).toHaveLength(1);
  expect(
    replay.frames.filter(({ stage }) => stage === 'refused-fill'),
  ).toHaveLength(1);
  expect(
    replay.frames.filter(({ stage }) => stage === 'choice').at(-1),
  ).toMatchObject({ target: undefined });
  expect(replay.reports).toHaveLength(1);
  expect(replay.output).toEqual({ trigger: 1 });
}, 30_000);
