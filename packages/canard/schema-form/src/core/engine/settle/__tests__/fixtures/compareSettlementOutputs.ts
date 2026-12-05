import { expect } from 'vitest';

import type { Result } from '../../../__tests__/step-reference/types';
import type { SettlementOutcome } from '../../types/operation';
import type { SettlementState } from '../../types/settlementState';

/**
 * Compare a completed operation's root output, live addresses and per-field outputs with the reference.
 * It leaves out types, memory and kept sources, for forms such as virtual groups whose type reading the engine
 * publishes in another shape than the reference (the engine lists no types for a group, the reference every kind).
 * @param _state - Mounted engine store, unused
 * @param actual - Engine outcome of the operation
 * @param reference - Reference outcome on its independent history
 */
export function compareSettlementOutputs(
  _state: SettlementState,
  actual: SettlementOutcome,
  reference: Result,
): void {
  if (actual.kind !== 'settled') throw Error('Expected a completed operation');
  expect(actual.published.output).toStrictEqual(reference.readings.get('')?.output);
  const fields = new Map(
    [...actual.published.fields.values()].map((field) => [
      field.context.dataPath,
      field,
    ]),
  );
  const live = [...reference.readings].filter(([, reading]) => reading.isLive);
  expect([...fields.keys()].sort()).toStrictEqual(live.map(([path]) => path).sort());
  for (const [path, reading] of live)
    expect(fields.get(path)?.output, path).toStrictEqual(reading.output);
}
