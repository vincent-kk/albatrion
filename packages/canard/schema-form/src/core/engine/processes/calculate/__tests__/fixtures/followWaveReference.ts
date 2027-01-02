import { expect } from 'vitest';

import { joinPointer } from '../../../../../../helpers/jsonPointer';
import {
  type WaveHistory,
  startWaveHistory,
} from '../../../../__tests__/fixtures/startWaveHistory';
import type { BlueprintSchema } from '../../../../structures/blueprint';
import type { Calculator } from '../../structures/contract/types/calculator';
import { observeEngineOperations } from './engineObservers';
import type { StepReferenceFollower } from './followStepReference';
import { listLiveReadings } from './listLiveReadings';
import { referenceOperationOf } from './referenceOperationOf';

/**
 * Follow every operation of the engines created while active with the wave reference, and require the same root output,
 * live fields and own values after each. What the reference does not model, such as sources, types and reports, stays
 * with the caller's own assertions.
 * @param schema - Authored schema of the one tree the caller builds.
 * @returns The follower; `check` throws the first difference, or the operation the reference has no counterpart of, and
 *   `restore` detaches it. `outside` is always undefined, because no operation is skipped.
 */
export function followWaveReference(
  schema: BlueprintSchema,
): StepReferenceFollower {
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
  return {
    check() {
      if (failures.length > 0) throw failures[0];
    },
    get compared() {
      return compared;
    },
    outside: undefined,
    restore: detach,
  };
}
/** Compare the engine's readings after one operation. */
function compareWithWaves(engine: Calculator, reference: WaveHistory): void {
  expect(engine.read(engine.rootRef)?.output).toStrictEqual(reference.output());
  const fields = new Map(
    listLiveReadings(engine).map(({ path, reading }) => [path, reading]),
  );
  const live = reference.live();
  const pointers = live.map((path) => joinPointer(path.map(String)));
  expect([...fields.keys()].sort()).toStrictEqual([...pointers].sort());
  for (const [index, path] of live.entries())
    expect(fields.get(pointers[index]!)?.value, pointers[index]!).toStrictEqual(
      reference.read(path).own,
    );
}
