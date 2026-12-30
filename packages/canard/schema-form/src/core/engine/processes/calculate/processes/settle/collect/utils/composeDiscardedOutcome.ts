import {
  ARRAY_METHOD_INSERT,
  ARRAY_METHOD_PUSH,
} from '@/schema-form/core/engine/foundations/constants/arrayMethod';
import {
  OPERATION_KIND_ARRAY,
  OPERATION_KIND_WRITE,
  WRITE_MODE_MERGE,
  WRITE_ORIGIN_INPUT,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';
import { WRITER_KIND_CALLER } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { OperationInput } from '../../../../structures/contract/types/calculator';
import type {
  Report,
  SettledOutcome,
} from '../../../../structures/contract/types/operationOutcome';
import { EMPTY_LIST } from '../../../../structures/state/constants/empty';
import { composeSettledOutcome } from './collectOutcome/composeSettledOutcome';

/**
 * Compose the outcome of an input that was discarded: nothing changed, so every list is empty and the boundary is
 * `none`. A write still names its target and the value an input element showed, because that element now differs from
 * the kept value and has to be drawn again. A `push` or an `insert` answers the array's kept length.
 * @param input - The discarded input.
 * @param kept - The target's address and its member count in the kept form.
 * @param reports - What the input reported (`collectDiscardedReports`).
 * @returns The settled outcome of an unchanged form.
 */
export function composeDiscardedOutcome(
  input: OperationInput,
  kept: {
    readonly segments: readonly (string | number)[];
    readonly extent: number;
  },
  reports: readonly Report[],
): SettledOutcome {
  const isWrite = input.kind === OPERATION_KIND_WRITE;
  const isGrowth =
    input.kind === OPERATION_KIND_ARRAY &&
    (input.verb.kind === ARRAY_METHOD_PUSH ||
      input.verb.kind === ARRAY_METHOD_INSERT);
  return composeSettledOutcome(
    {
      candidates: EMPTY_LIST,
      loadScope: -1,
      target: -1,
      commits: false,
      touches: isWrite
        ? [
            {
              segments: kept.segments,
              isWhole: input.mode !== WRITE_MODE_MERGE,
              writer: WRITER_KIND_CALLER,
            },
          ]
        : EMPTY_LIST,
      // They are in order already.
      reports: undefined,
      emission:
        isWrite && input.origin === WRITE_ORIGIN_INPUT
          ? { value: input.value }
          : undefined,
      departures: EMPTY_LIST,
      relocations: EMPTY_LIST,
      addressed: EMPTY_LIST,
      verbResult: isGrowth ? { value: kept.extent } : undefined,
    },
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    EMPTY_LIST,
    reports,
  );
}
