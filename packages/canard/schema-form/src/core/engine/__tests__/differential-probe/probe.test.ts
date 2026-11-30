import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';

import { engineModes } from '../../utils/cache/engineModes';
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
function replay(expanded: boolean, progress: string) {
  const { report, clear } = publishBoundary(progress);
  try {
    return summarizeProbe(generateCorpus(expanded), report);
  } finally {
    clear();
  }
}

it(
  pinnedTitle,
  async () => {
    if (!boundaryFile)
      return runIsolatedProbe(pinnedTitle, engineModes.isDeriveShadowEnabled);
    const summary = replay(false, boundaryFile);
    const report = process.env.SCHEMA_FORM_PROBE_REPORT;
    if (report) writeFileSync(report, stringify(summary));
    expect(summary).toMatchObject({ forms: 80, operations: 272 });
    expect(
      summary.observations.filter(
        ({ classification }) => classification === 'unregistered',
      ),
    ).toStrictEqual([]);
    const registry = Object.entries(differenceRegistry);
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

it.runIf(process.env.SCHEMA_FORM_PROBE_RANGE === 'wide')(
  expandedTitle,
  async () => {
    if (!boundaryFile)
      return runIsolatedProbe(expandedTitle, engineModes.isDeriveShadowEnabled);
    const summary = replay(true, boundaryFile);
    const report = process.env.SCHEMA_FORM_PROBE_WIDE_REPORT;
    if (report) writeFileSync(report, stringify(summary));
    expect(summary).toMatchObject({ forms: 155, operations: 698 });
    expect(
      summary.observations.filter(
        ({ classification }) => classification === 'unregistered',
      ),
    ).toStrictEqual([]);
  },
  replayTestTimeoutMs,
);
