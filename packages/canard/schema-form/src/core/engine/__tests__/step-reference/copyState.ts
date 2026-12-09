import { clone, cloneLite } from '@winglet/common-utils/object';

import { copyMemory } from './copyMemory';
import { copySources } from './copySources';
import { copyWriteInput } from './settleInput/copyWriteInput';
import type { Reading, State } from './types';

/**
 * Copy the independently replayable parts of a reference checkpoint.
 * @param state - Persistent operation inputs and their solved readings.
 * @returns An independent checkpoint that retains opaque inputs by reference.
 */
export function copyState(state: State): State {
  const {
    sources,
    memory,
    committed,
    failedReadings,
    loadSnapshot,
    arrayOrigins,
    flagRegister,
    ...metadata
  } = state;
  return {
    ...clone(metadata),
    sources: copySources(sources),
    memory: copyMemory(memory),
    committed: copyReadings(committed),
    ...(failedReadings && { failedReadings: copyReadings(failedReadings) }),
    ...(flagRegister && { flagRegister: new Map(flagRegister) }),
    loadSnapshot: copyWriteInput(loadSnapshot),
    ...(arrayOrigins && {
      arrayOrigins: new Map(
        Array.from(arrayOrigins, ([path, values]) => [
          path,
          values.map((value) => copyWriteInput(value)),
        ]),
      ),
    }),
  };
}

/**
 * Copy published data without turning opaque objects into branch containers.
 * @param readings - Published readings keyed by pointer.
 * @returns An independent map and set of reading records.
 */
function copyReadings(readings: Map<string, Reading>): Map<string, Reading> {
  return new Map(
    Array.from(
      readings,
      ([path, { value, output, keptSource, ...metadata }]) => [
        path,
        {
          ...cloneLite(metadata),
          value: copyWriteInput(value),
          output: copyWriteInput(output),
          keptSource: copyWriteInput(keptSource),
        },
      ],
    ),
  );
}
