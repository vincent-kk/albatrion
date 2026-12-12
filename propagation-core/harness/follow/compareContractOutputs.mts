// Unit H2: the contract counterpart of the product fixture settle/__tests__/fixtures/compareSettlementOutputs.ts.
import { expect } from 'vitest';

import type { Result } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/__tests__/step-reference/types.ts';
import type { FormEngine } from '../../settle/types/engineContract/formEngine.ts';
import { listLiveReadings } from './listLiveReadings.mts';

/**
 * Compare a settled contract operation's root output, live addresses and per-field outputs with the reference, as the
 * product's outputs-only comparison does.
 * @param engine - The engine after its operation.
 * @param reference - The reference's result on its own history.
 */
export function compareContractOutputs(engine: FormEngine, reference: Result): void {
  expect(engine.rootOutput).toStrictEqual(reference.readings.get('')?.output);
  const fields = new Map(listLiveReadings(engine).map(({ path, reading }) => [path, reading]));
  const live = [...reference.readings].filter(([, reading]) => reading.isLive);
  expect([...fields.keys()].sort()).toStrictEqual(live.map(([path]) => path).sort());
  for (const [path, reading] of live) expect(fields.get(path)?.output, path).toStrictEqual(reading.output);
}
