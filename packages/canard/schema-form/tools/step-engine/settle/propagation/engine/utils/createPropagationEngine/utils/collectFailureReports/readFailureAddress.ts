import type { Report } from '../../../../../../types/engineContract/operationOutcome';
import type { EngineState } from '../../../../../types/engineState';
import type { Form } from '../../../../../types/form';
import { findLiveTwin } from '../../../../../utils/selections/findLiveTwin';
import { readSelection } from '../../../../../utils/selections/readSelection';
import { formatPath } from '../formatPath';
import { readFacts } from '../lifetimes/readFacts';
import { readRef } from '../lifetimes/readRef';
import { readSegments } from '../lifetimes/readSegments';

type Address = Extract<Report, { kind: 'failure' }>['host'];

/**
 * Resolve the report address through its live candidate when present, otherwise through its layout.
 * @param state - The engine with the committed lifetime refs.
 * @param form - The committed form.
 * @param id - A representative occurrence of the failing rule's address.
 * @returns The declared address and the reference when the field is live.
 */
export function readFailureAddress(state: EngineState, form: Form, id: number): Address {
  const live = findLiveTwin(form, id);
  const at = live < 0 ? id : live;
  const ref = live >= 0 ? readRef(state, form, at) : -1;
  const edge = readSelection(form, at)?.edge ?? readFacts(state, form, at).edge;
  return { path: formatPath(readSegments(state, form, at)), edge, ref: ref >= 0 ? state.refOf[at] : undefined };
}
