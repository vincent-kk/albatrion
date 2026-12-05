import { expect } from 'vitest';

import type { runDefaultReplay } from './runDefaultReplay';
import type { ReplayFrame } from './types';

/** Trace channels checked at every interpreter boundary, including absent choices. */
const channels = [
  'target',
  'mark',
  'alias',
  'charge',
  'refusal',
  'report',
  'order',
] as const satisfies readonly (keyof ReplayFrame)[];

/**
 * Compare frozen and current observations without normalizing away ordering or aliasing.
 * @param current - Replay through the current mounted engine
 * @param frozen - Replay through the frozen U4 pipeline
 * @param scene - Diagnostic label for the particular schema and load
 */
export function compareDefaultReplay(
  current: ReturnType<typeof runDefaultReplay>,
  frozen: ReturnType<typeof runDefaultReplay>,
  scene: string,
): void {
  expect(
    current.frames.map(({ stage }) => stage),
    `${scene} · boundaries`,
  ).toEqual(frozen.frames.map(({ stage }) => stage));
  for (const channel of channels)
    expect(
      current.frames.map((frame) => frame[channel]),
      `${scene} · ${channel}`,
    ).toEqual(frozen.frames.map((frame) => frame[channel]));
  expect(current.reports, `${scene} · delivered reports`).toEqual(
    frozen.reports,
  );
  expect(current.thrown, `${scene} · thrown report`).toEqual(frozen.thrown);
  expect(current.output, `${scene} · committed output`).toEqual(frozen.output);
}
