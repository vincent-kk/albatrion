import type { Report } from '../../../../../../types/engineContract/operationOutcome';
import type { EngineState } from '../../../../../types/engineState';
import type { Form } from '../../../../../types/form';
import { readFacts } from '../lifetimes/readFacts';
import { readFailureAddress } from './readFailureAddress';

/**
 * Build one failure report for a condition occurrence and its resolved addresses.
 * @param state - The engine with the committed refs.
 * @param form - The committed form.
 * @param owner - Representative field at the gate's host.
 * @param id - The failing gate.
 * @param cause - The thrown value.
 * @returns One failure report, with a target only for a raw target read.
 */
export function readGateFailure(state: EngineState, form: Form, owner: number, id: number, cause: unknown): Extract<Report, { kind: 'failure' }> {
  const gate = form.template[id].boundGates?.get(form.local[id]);
  const schemaPath = gate?.input.schemaPath ?? readFacts(state, form, owner).selections[0].gates.at(-1)!.schemaPath;
  const target = gate && gate.rawTarget >= 0 ? readFailureAddress(state, form, form.instanceMap[id][gate.rawTarget]) : undefined;
  const subject = gate && 'guarded' in gate.input.condition ? 'guard' : 'gate';
  return { kind: 'failure', subject, cause, schemaPath, host: readFailureAddress(state, form, owner), target };
}
