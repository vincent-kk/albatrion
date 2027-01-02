import { isArray } from '@winglet/common-utils/filter';

import {
  ARRAY_METHOD_INSERT,
  ARRAY_METHOD_PUSH,
  ARRAY_METHOD_UPDATE,
} from '@/schema-form/core/engine/foundations/constants/arrayMethod';
import {
  OPERATION_REPORT_VALUE_REFUSED,
  WRITER_KIND_CALLER,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import { ARRAY_VERB_CLEAR } from '../../../../../structures/contract/constants/arrayVerb';
import type { OperationInput } from '../../../../../structures/contract/types/calculator';
import type { Touch } from '../../../../../structures/contract/types/operationOutcome';
import { EMPTY_LIST } from '../../../../../structures/state/constants/empty';
import type { State } from '../../../../../structures/state/types/state';
import { formatPath } from '../../../../../structures/state/utils/address/formatPath';
import type { VerbEffect } from '../../types/verbEffect';
import { write } from '../inputs/write';

/**
 * Run an array verb at a live field that shows a list whole, because no declaration of it has rows: the field is written the edited list. No
 * row has a lifetime here, so nothing moves. The bounds and the answers are those of the verbs at an array
 * (`insertVerbItem`, `removeVerbItems`, `updateVerbItem`).
 * @param state - The core state.
 * @param field - The live field; its source is a list.
 * @param verb - The verb.
 * @param segments - The field's address.
 * @param touches - Gains the caller's touch.
 * @returns What the verb did.
 * @throws Error when the field shows no list (an internal error: `canEditItems` was skipped).
 */
export function editWholeList(
  state: State,
  field: number,
  verb: Extract<OperationInput, { kind: 'array' }>['verb'],
  segments: readonly (string | number)[],
  touches: Touch[],
): VerbEffect {
  const source = state.stored[state.slot[field]];
  if (!isArray(source))
    throw new Error('internal: an array verb at a field that shows no list');
  const list = [...source];
  const count = list.length;
  const isInsertion =
    verb.kind === ARRAY_METHOD_PUSH || verb.kind === ARRAY_METHOD_INSERT;
  const index =
    verb.kind === ARRAY_METHOD_PUSH
      ? count
      : 'index' in verb
        ? verb.index
        : verb.kind === ARRAY_VERB_CLEAR
          ? 0
          : count - 1;
  const answer = (value: unknown): VerbEffect => ({
    movedOccurrences: EMPTY_LIST,
    relocations: EMPTY_LIST,
    addressed: EMPTY_LIST,
    verbResult: value === undefined ? undefined : { value },
  });
  const last = isInsertion ? count : count - 1;
  if (!Number.isInteger(index) || index < 0 || index > last)
    return answer(isInsertion ? count : undefined);
  const removed = list.splice(
    index,
    isInsertion ? 0 : verb.kind === ARRAY_VERB_CLEAR ? count : 1,
    ...('value' in verb ? [verb.value] : []),
  );
  write(state, field, list);
  if (state.hasRefusedInput) {
    (state.inputReports ??= []).push({
      kind: OPERATION_REPORT_VALUE_REFUSED,
      path: formatPath([...segments, index]),
    });
    return answer(isInsertion ? count : removed[0]);
  }
  touches.push({ segments, isWhole: false, writer: WRITER_KIND_CALLER });
  if (isInsertion) return answer(list.length);
  if (verb.kind === ARRAY_METHOD_UPDATE) return answer(verb.value);
  return answer(verb.kind === ARRAY_VERB_CLEAR ? undefined : removed[0]);
}
