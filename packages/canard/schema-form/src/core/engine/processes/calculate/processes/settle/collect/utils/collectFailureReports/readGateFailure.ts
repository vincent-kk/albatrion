import {
  GUARD_CONDITION_KEY,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/conditions';

import {
  FAILURE_SUBJECT_GUARD,
  OPERATION_REPORT_FAILURE,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import {
  FAILURE_SUBJECT_GATE,
} from '@/schema-form/core/engine/processes/calculate/structures/state/constants/reportSource';

import type { Report } from '../../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';
import { readFacts } from '../../../utils/lifetimes/readFacts';
import { readFailureAddress } from './readFailureAddress';

/**
 * Build one failure report for a condition occurrence and its resolved addresses.
 * @param engineState - The engine with the committed refs.
 * @param state - The committed state.
 * @param owner - Representative field at the gate's host.
 * @param id - The failing gate.
 * @param cause - The thrown value.
 * @returns One failure report, with a target only for a raw target read.
 */
export function readGateFailure(engineState: EngineState, state: State, owner: number, id: number, cause: unknown): Extract<Report, { kind: 'failure' }> {
  const gate = state.template[id].boundGates?.get(state.local[id]);
  const schemaPath = gate?.input.schemaPath ?? readFacts(engineState, state, owner).selections[0].gates.at(-1)!.schemaPath;
  const target = gate && gate.rawTarget >= 0 ? readFailureAddress(engineState, state, state.instanceMap[id][gate.rawTarget]) : undefined;
  const subject = gate && GUARD_CONDITION_KEY in gate.input.condition ? FAILURE_SUBJECT_GUARD : FAILURE_SUBJECT_GATE;
  return { kind: OPERATION_REPORT_FAILURE, subject, cause, schemaPath, host: readFailureAddress(engineState, state, owner), target };
}
