import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';

import { generateCorpus } from './corpus/generateCorpus';
import { orderForms } from './corpus/orderForms';
import { structureForms } from './corpus/structureForms';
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

it('typing gate reload agrees with the reference', () => {
  const form = structureForms(1).find(
    ({ name }) => name === 'typing-gate-holds-for-its-own-reading',
  )!;
  const result = summarizeProbe([form]);
  expect(result.operations).toBe(3);
  expect(result.rejections).toStrictEqual([]);
  expect(result.observations).toStrictEqual([]);
});

it.each(orderForms(1))('compares $name against the reference', (form) => {
  const result = summarizeProbe([form]);
  expect(result.operations).toBe(2);
  expect(result.rejections).toStrictEqual([]);
  expect(result.observations).toStrictEqual([]);
});

it(
  pinnedTitle,
  async () => {
    if (!boundaryFile) return runIsolatedProbe(pinnedTitle);
    const summary = replay(false, boundaryFile);
    const report = process.env.SCHEMA_FORM_PROBE_REPORT;
    if (report) writeFileSync(report, stringify(summary));
    expect(summary).toMatchObject({ forms: 81, operations: 265 });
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
  },
  replayTestTimeoutMs,
);

it.runIf(process.env.SCHEMA_FORM_PROBE_RANGE === 'wide')(
  expandedTitle,
  async () => {
    if (!boundaryFile) return runIsolatedProbe(expandedTitle);
    const summary = replay(true, boundaryFile);
    const report = process.env.SCHEMA_FORM_PROBE_WIDE_REPORT;
    if (report) writeFileSync(report, stringify(summary));
    expect(summary).toMatchObject({ forms: 156, operations: 691 });
    expect(
      summary.observations.filter(
        ({ classification }) => classification === 'unregistered',
      ),
    ).toStrictEqual([]);
  },
  replayTestTimeoutMs,
);
