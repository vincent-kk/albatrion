import { expect } from 'vitest';

import { joinPointer } from '../../../../../../helpers/jsonPointer';
import { expectOwnValue } from '../../../../__tests__/fixtures/expectOwnValue';
import {
  type WaveHistory,
  startWaveHistory,
} from '../../../../__tests__/fixtures/startWaveHistory';
import type { BlueprintSchema } from '../../../../structures/blueprint';
import type { Calculator } from '../../structures/contract/types/calculator';
import { observeEngineOperations } from './engineObservers';
import { listLiveReadings } from './listLiveReadings';
import { referenceOperationOf } from './referenceOperationOf';

/**
 * Run one public history while the wave reference settles every operation too, and require the same root output, live
 * fields and own values after each. What the reference does not model, such as sources, types and reports, stays with
 * the history's own assertions.
 * @param schema - Authored schema of the one tree the history builds.
 * @param history - Builds the tree from `schema`, applies public operations and asserts the remaining readings.
 * @returns What the history returns.
 * @throws Error when the reference has no counterpart of an operation; none is skipped.
 */
export function runOnWaveReference<Result>(
  schema: BlueprintSchema,
  history: () => Result,
): Result {
  let reference: WaveHistory | undefined;
  let compared = 0;
  const failures: unknown[] = [];
  const detach = observeEngineOperations((engine, input) => {
    const operation = referenceOperationOf(input, engine);
    if (operation === undefined) return undefined;
    return (outcome) => {
      if (outcome.kind !== 'settled' || failures.length > 0) return;
      try {
        if (reference) reference.submit(operation);
        else if ('kind' in operation && operation.kind === 'load')
          reference = startWaveHistory(schema, operation);
        else {
          // The reference has no form before a load, so a first write follows an empty one.
          reference = startWaveHistory(schema, {
            kind: 'load',
            value: undefined,
          });
          reference.submit(operation);
        }
        compareWithWaves(engine, reference);
        compared++;
      } catch (error) {
        failures.push(error);
      }
    };
  });
  try {
    const result = history();
    if (failures.length > 0) throw failures[0];
    expect(compared).toBeGreaterThan(0);
    return result;
  } finally {
    detach();
  }
}
/** Compare the engine's readings after one operation. */
function compareWithWaves(engine: Calculator, reference: WaveHistory): void {
  expect(engine.rootOutput).toStrictEqual(reference.output());
  const fields = new Map(
    listLiveReadings(engine).map(({ path, reading }) => [path, reading]),
  );
  const live = reference.live();
  const pointers = live.map((path) => joinPointer(path.map(String)));
  expect([...fields.keys()].sort()).toStrictEqual([...pointers].sort());
  for (const [index, path] of live.entries())
    expectOwnValue(
      fields.get(pointers[index]!)?.value,
      reference.read(path).own,
      pointers[index]!,
    );
}
