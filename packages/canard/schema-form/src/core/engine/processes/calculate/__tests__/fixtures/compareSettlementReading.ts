import { expect } from 'vitest';

import { compileSchema } from '../../../../__tests__/step-reference/compileSchema';
import type { Result, Schema } from '../../../../__tests__/step-reference/types';
import type { FormEngine } from '../../structures/contract/types/formEngine';
import type { SettledOutcome } from '../../structures/contract/types/operationOutcome';
import { compareOperationReports } from './compareOperationReports';
import { listLiveReadings } from './listLiveReadings';

/**
 * Compare a settled contract operation with the reference: the root output, the declaration and budget reports, the
 * diagnostic endpoint (boundary `firstSolved` or `callerOnly`), one live reading per address, the live address set, and
 * per live field its kinds, output, value, misfit, type conflict and source; the cleared interaction flags
 * (`interactionClears`); and, outside a diagnostic endpoint, a live field at every committed live reference address.
 * Not compared, because no contract member carries them: projection settings (`omitEmpty`, `omitTrailingEmpty`),
 * departure settings, the source owner's node type, the one-source-per-owner store check, the committed effective
 * schema, default marks, derived keys and derived settings, the committed types and settings at a diagnostic endpoint,
 * and the raw inactive storage rows (`readInactiveEntries` gives path and value, no owner and no extent).
 * @param engine - The engine after its operation.
 * @param actual - The settled outcome.
 * @param reference - The reference's result on its own history.
 * @param schema - The authored schema of the followed tree.
 */
export function compareSettlementReading(engine: FormEngine, actual: SettledOutcome, reference: Result, schema: Schema): void {
  const template = compileSchema(schema);
  expect(engine.rootOutput).toStrictEqual(reference.readings.get('')?.output);
  compareOperationReports(actual, reference, template);
  const isDiagnostic = actual.boundary === 'firstSolved' || actual.boundary === 'callerOnly';
  expect(isDiagnostic, 'diagnostic endpoint').toBe(reference.state.failedReadings !== undefined);
  const readings = listLiveReadings(engine);
  const paths = readings.map(({ path }) => path);
  expect(paths.filter((path, index) => paths.indexOf(path) !== index), 'addresses with more than one live reading').toStrictEqual([]);
  const fields = new Map(readings.map(({ path, reading }) => [path, reading]));
  const live = [...reference.readings].filter(([, reading]) => reading.isLive);
  expect([...fields.keys()].sort()).toStrictEqual(live.map(([path]) => path).sort());
  for (const [path, reading] of live) {
    const field = fields.get(path);
    if (!field) throw Error('No live engine field at ' + path);
    expect([...field.kinds], path).toStrictEqual(reading.types);
    expect(field.output, path).toStrictEqual(reading.output);
    expect(field.value, path + ' local reading').toStrictEqual(reading.value);
    expect(field.isMisfit, path + ' misfit').toBe(reading.isMisfit === true);
    expect(field.hasTypeConflict || undefined, path + ' type conflict').toStrictEqual(reading.hasTypeConflict);
    expect(field.source, path + ' live source').toStrictEqual(reading.keptSource);
  }
  const livePaths = new Map(live.map(([path, reading]) => [reading.instance, path]));
  const refPaths = new Map(readings.map(({ ref, path }) => [ref, path]));
  expect(actual.interactionClears.map(({ ref }) => refPaths.get(ref)).sort(), 'cleared interaction flags').toStrictEqual(
    (reference.interactionResets ?? []).map((instance) => livePaths.get(instance)).sort(),
  );
  if (isDiagnostic) return;
  for (const [path, reading] of reference.state.committed)
    if (reading.isLive && !fields.has(path)) throw Error('No committed engine binding at ' + path);
}
