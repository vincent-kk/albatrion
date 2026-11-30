import { expect } from 'vitest';

import type { Result } from '../../../__tests__/step-reference/types';
import type { SettlementOutcome } from '../../types/operation';
import type { SettlementState } from '../../types/settlementState';

/**
 * Compare a completed operation from each interpreter without sharing their state.
 * @param state - Mounted engine store after its own operation
 * @param actual - Engine outcome before the edge delivers reports
 * @param reference - Reference outcome on its independent history
 */
export function compareSettlementReading(
  state: SettlementState,
  actual: SettlementOutcome,
  reference: Result,
): void {
  if (actual.kind !== 'settled') throw Error('Expected a completed operation');
  expect(actual.published.output).toEqual(reference.readings.get('')?.output);
  const reported = actual.reports.filter(({ kind }) => kind === 'declaration');
  expect(reported).toHaveLength(reference.failures?.length ?? 0);
  expect(actual.reports.some(({ kind }) => kind === 'budget')).toBe(
    Boolean(reference.error),
  );
  const fields = new Map(
    [...actual.published.fields.values()].map((field) => [
      field.context.dataPath,
      field,
    ]),
  );
  const live = [...reference.readings].filter(([, reading]) => reading.isLive);
  expect([...fields.keys()].sort()).toEqual(live.map(([path]) => path).sort());
  for (const [path, reading] of live) {
    const field = fields.get(path);
    expect(field?.types, path).toEqual(reading.types);
    expect(field?.output, path).toEqual(reading.output);
    if (field && !reference.error) {
      const memory = state.memory.get(field.instance);
      expect(memory?.hasTakenDefault === true, path).toBe(
        reference.state.memory.marks.has(reading.instance),
      );
      expect(memory?.derivedKey?.inputs, path).toEqual(
        reference.state.memory.keys.get(reading.instance)?.inputs,
      );
    }
  }
}
