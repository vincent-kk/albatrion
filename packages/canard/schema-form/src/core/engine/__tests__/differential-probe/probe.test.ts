import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';

import { engineModes } from '../../utils/cache/engineModes';
import { generateCorpus } from './corpus/generateCorpus';
import {
  differenceRegistry,
  outsideReferenceRegistry,
} from './differenceRegistry';
import { summarizeProbe } from './summary/summarizeProbe';

/** Serialize a result with readable callback bodies in defect witnesses. */
const stringify = (summary: ReturnType<typeof summarizeProbe>) =>
  JSON.stringify(
    summary,
    (_, value: unknown) =>
      typeof value === 'function' ? String(value) : value,
    2,
  );

it('pins the differences between the engine and the reference at every operation', () => {
  const summary = summarizeProbe(generateCorpus(false));
  const report = process.env.SCHEMA_FORM_PROBE_REPORT;
  if (report) writeFileSync(report, stringify(summary));
  expect(
    summary.observations.filter(
      ({ classification }) => classification === 'unregistered',
    ),
  ).toStrictEqual([]);
  const expected = Object.fromEntries(
    Object.entries(differenceRegistry).map(([name, { forms, signature }]) => [
      name,
      { forms, signature },
    ]),
  );
  expect(summary.histogram).toStrictEqual(expected);
  for (const [name, { witness }] of Object.entries(differenceRegistry)) {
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
});

it.runIf(process.env.SCHEMA_FORM_PROBE_RANGE === 'wide')(
  'replays the wider reference-sampled corpus',
  () => {
    const summary = summarizeProbe(generateCorpus(true));
    const report = process.env.SCHEMA_FORM_PROBE_WIDE_REPORT;
    if (report) writeFileSync(report, stringify(summary));
    expect(summary.forms).toBeGreaterThan(0);
    expect(summary.operations).toBeGreaterThan(summary.forms);
    expect(
      summary.observations.filter(
        ({ classification }) => classification === 'unregistered',
      ),
    ).toStrictEqual([]);
  },
  60_000,
);
