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
  'injects',
  'resetInteraction',
  'settings',
  'effectiveSchema',
  'selectedDeclarationIds',
  'defaultPlaces',
  'latentDefaultPlaces',
  'defaultDependencies',
] satisfies readonly (keyof ReplayFrame)[];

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
  expect.soft(
    current.frames.map(({ stage }) => stage),
    `${scene} · boundaries`,
  ).toStrictEqual(frozen.frames.map(({ stage }) => stage));
  for (const channel of channels)
    expect.soft(
      current.frames.map((frame) => frame[channel]),
      `${scene} · ${channel}`,
    ).toStrictEqual(frozen.frames.map((frame) => frame[channel]));
  expect.soft(current.reports, `${scene} · delivered reports`).toStrictEqual(
    frozen.reports,
  );
  expect.soft(current.thrown, `${scene} · thrown report`).toStrictEqual(
    frozen.thrown,
  );
  expect.soft(current.output, `${scene} · committed output`).toStrictEqual(
    frozen.output,
  );
  expect.soft(current.outputs, `${scene} · operation outputs`).toStrictEqual(
    frozen.outputs,
  );
}
