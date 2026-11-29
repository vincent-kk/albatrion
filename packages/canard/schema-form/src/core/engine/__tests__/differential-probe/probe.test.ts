import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';

import { engineModes } from '../../utils/cache/engineModes';
import type { Switches } from '../step-reference/types';
import { generateCorpus } from './corpus/generateCorpus';
import {
  differenceRegistry,
  outsideReferenceRegistry,
} from './differenceRegistry';
import { replayTestTimeoutMs } from './replay/limits';
import { publishBoundary } from './replay/publishBoundary';
import { runIsolatedProbe } from './replay/runIsolatedProbe';
import { summarizeProbe } from './summary/summarizeProbe';

/** Private progress file supplied only by the outer test process. */
const boundaryFile = process.env.SCHEMA_FORM_PROBE_BOUNDARY_FILE;

/** Test selected to replay the pinned range. */
const pinnedTitle =
  'pins the differences between the engine and the reference at every operation';

/** Test selected to replay the expanded range. */
const expandedTitle = 'replays the wider reference-sampled corpus';

/** Serialize a result with readable callback bodies in defect witnesses. */
const stringify = (summary: ReturnType<typeof summarizeProbe>) =>
  JSON.stringify(
    summary,
    (_, value: unknown) =>
      typeof value === 'function' ? String(value) : value,
    2,
  );

/** Run the requested range and clear the watchdog when the final boundary ends. */
function replay(
  expanded: boolean,
  progress: string,
  options: Pick<Switches, 'neverLiveReactionWrites'> = {},
) {
  const { report, clear } = publishBoundary(progress);
  try {
    return summarizeProbe(generateCorpus(expanded), options, report);
  } finally {
    clear();
  }
}

it.each(['reverted', 'kept'] as const)(
  pinnedTitle + ' with %s never-live reaction writes',
  async (mode) => {
    if (!boundaryFile)
      return runIsolatedProbe(
        pinnedTitle + ' with ' + mode + ' never-live reaction writes',
        engineModes.isDeriveShadowEnabled,
      );
    const summary = replay(
      false,
      boundaryFile,
      mode === 'kept' ? { neverLiveReactionWrites: mode } : undefined,
    );
    const report =
      mode === 'reverted'
        ? process.env.SCHEMA_FORM_PROBE_REPORT
        : process.env.SCHEMA_FORM_PROBE_KEPT_REPORT;
    if (report) writeFileSync(report, stringify(summary));
    expect(
      summary.observations.filter(
        ({ classification }) => classification === 'unregistered',
      ),
    ).toStrictEqual([]);
    const registry = Object.entries(differenceRegistry).filter(
      ([name]) => mode === 'reverted' || name !== 'never-live-reaction-write',
    );
    const expected = Object.fromEntries(
      registry.map(([name, { forms, signature }]) => [
        name,
        { forms, signature },
      ]),
    );
    expect(summary.histogram).toStrictEqual(expected);
    for (const [name, { witness }] of registry) {
      const observed = summary.observations.some(
        (observation) =>
          observation.classification === name &&
          observation.form === witness.form &&
          observation.operation === witness.operation,
      );
      expect(observed, name + ': ' + witness.form).toBe(true);
    }
    expect(
      Object.fromEntries(
        summary.rejections.map(({ form, reason }) => [form, reason]),
      ),
    ).toStrictEqual(outsideReferenceRegistry);
    if (
      engineModes.gateWheel === 'skip' &&
      engineModes.gateSelection === 'table' &&
      engineModes.gatePredicate === 'on' &&
      !engineModes.isDeriveShadowEnabled
    )
      expect(
        Object.entries(summary.fastPaths).flatMap(([name, hits]) =>
          hits === 0 ? [name] : [],
        ),
      ).toStrictEqual([]);
  },
  replayTestTimeoutMs,
);

it
  .runIf(process.env.SCHEMA_FORM_PROBE_RANGE === 'wide')
  .each(['reverted', 'kept'] as const)(
  expandedTitle + ' with %s never-live reaction writes',
  async (mode) => {
    if (!boundaryFile)
      return runIsolatedProbe(
        expandedTitle + ' with ' + mode + ' never-live reaction writes',
        engineModes.isDeriveShadowEnabled,
      );
    const summary = replay(
      true,
      boundaryFile,
      mode === 'kept' ? { neverLiveReactionWrites: mode } : undefined,
    );
    const report =
      mode === 'reverted'
        ? process.env.SCHEMA_FORM_PROBE_WIDE_REPORT
        : process.env.SCHEMA_FORM_PROBE_WIDE_KEPT_REPORT;
    if (report) writeFileSync(report, stringify(summary));
    expect(summary.forms).toBeGreaterThan(0);
    expect(summary.operations).toBeGreaterThan(summary.forms);
    expect(
      summary.observations.filter(
        ({ classification }) => classification === 'unregistered',
      ),
    ).toStrictEqual([]);
  },
  replayTestTimeoutMs,
);
