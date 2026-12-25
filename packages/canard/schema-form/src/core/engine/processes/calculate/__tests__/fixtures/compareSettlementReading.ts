import { expect } from 'vitest';

import { compileSchema } from '../../../../__tests__/step-reference/compileSchema';
import type { Result, Schema } from '../../../../__tests__/step-reference/types';
import { omitVacantSources } from '../../../../__tests__/fixtures/omitVacantSources';
import { restateTypeConflicts } from '../../../../__tests__/fixtures/restateTypeConflicts';
import { restateVacantItems } from '../../../../__tests__/fixtures/restateVacantItems';
import type { Calculator } from '../../structures/contract/types/calculator';
import type { SettledOutcome } from '../../structures/contract/types/operationOutcome';
import { compareOperationReports } from './compareOperationReports';
import { listLiveReadings } from './listLiveReadings';

/**
 * Compare a settled contract operation with the reference: the root output, the declaration reports, one live reading
 * per address, the live address set, and
 * per live field its kinds, output, value, misfit, type conflict and source; the cleared interaction flags
 * (`interactionClears`); and a live field at every committed live reference address. An operation that spent a budget
 * is not comparable: the engine discards it, and the reference publishes a checkpoint.
 * The reference's array items (`restateVacantItems`) and fields with a type conflict (`restateTypeConflicts`) are
 * restated first, and the sources of its
 * vacant leaf items are left out (`omitVacantSources`). Not compared, because no contract member carries them: projection settings (`omitEmpty`, `omitTrailingEmpty`),
 * the source owner's node type, the one-source-per-owner store check, the committed effective
 * schema, default marks, derived keys and derived settings,
 * and the raw inactive storage rows (`readInactiveEntries` gives path and value, no owner and no extent).
 * @param engine - The engine after its operation.
 * @param actual - The settled outcome.
 * @param reference - The reference's result on its own history.
 * @param schema - The authored schema of the followed tree.
 */
export function compareSettlementReading(engine: Calculator, actual: SettledOutcome, reference: Result, schema: Schema): void {
  const template = compileSchema(schema);
  const restated = restateVacantItems(restateTypeConflicts(reference.readings));
  expect(engine.read(engine.rootRef)?.output).toStrictEqual(restated.get('')?.output);
  compareOperationReports(actual, reference, template);
  expect(reference.state.failedReadings, 'the reference settled the operation').toBeUndefined();
  const readings = listLiveReadings(engine);
  const paths = readings.map(({ path }) => path);
  expect(paths.filter((path, index) => paths.indexOf(path) !== index), 'addresses with more than one live reading').toStrictEqual([]);
  const fields = new Map(readings.map(({ path, reading }) => [path, reading]));
  const live = [...restated].filter(([, reading]) => reading.isLive);
  expect([...fields.keys()].sort()).toStrictEqual(live.map(([path]) => path).sort());
  for (const [path, reading] of live) {
    const field = fields.get(path);
    if (!field) throw Error('No live engine field at ' + path);
    expect([...field.kinds], path).toStrictEqual(reading.types);
    expect(field.output, path).toStrictEqual(reading.output);
    expect(field.value, path + ' local reading').toStrictEqual(reading.value);
    expect(field.isMisfit, path + ' misfit').toBe(reading.isMisfit === true);
    expect(field.hasTypeConflict || undefined, path + ' type conflict').toStrictEqual(reading.hasTypeConflict);
    expect(omitVacantSources(reference.readings, path, field.source), path + ' live source').toStrictEqual(
      omitVacantSources(reference.readings, path, reading.keptSource),
    );
  }
  const livePaths = new Map(live.map(([path, reading]) => [reading.instance, path]));
  const refPaths = new Map(readings.map(({ ref, path }) => [ref, path]));
  expect(actual.interactionClears.map(({ ref }) => refPaths.get(ref)).sort(), 'cleared interaction flags').toStrictEqual(
    (reference.interactionResets ?? []).map((instance) => livePaths.get(instance)).sort(),
  );
  for (const [path, reading] of reference.state.committed)
    if (reading.isLive && restated.get(path)?.isLive !== false && !fields.has(path)) throw Error('No committed engine binding at ' + path);
}
