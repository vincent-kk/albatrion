import { expect } from 'vitest';

import { restateTypeConflicts } from '../../../../__tests__/fixtures/restateTypeConflicts';
import { restateVacantItems } from '../../../../__tests__/fixtures/restateVacantItems';
import type { Result } from '../../../../__tests__/step-reference/types';
import type { Calculator } from '../../structures/contract/types/calculator';
import { listLiveReadings } from './listLiveReadings';

/**
 * Compare a settled contract operation's root output, live addresses and per-field outputs with the reference, its array
 * items and type conflicts restated (`restateVacantItems`, `restateTypeConflicts`), as the product's outputs-only comparison does.
 * @param engine - The engine after its operation.
 * @param reference - The reference's result on its own history.
 */
export function compareSettlementOutputs(engine: Calculator, reference: Result): void {
  const restated = restateVacantItems(restateTypeConflicts(reference.readings));
  expect(engine.read(engine.rootRef)?.output).toStrictEqual(restated.get('')?.output);
  const fields = new Map(listLiveReadings(engine).map(({ path, reading }) => [path, reading]));
  const live = [...restated].filter(([, reading]) => reading.isLive);
  expect([...fields.keys()].sort()).toStrictEqual(live.map(([path]) => path).sort());
  for (const [path, reading] of live) expect(fields.get(path)?.output, path).toStrictEqual(reading.output);
}
