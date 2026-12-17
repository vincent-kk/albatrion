import type { Report } from '../../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';
import { formatPath } from '../../../../../structures/state/utils/address/formatPath';
import { readFacts } from '../../../utils/lifetimes/readFacts';
import { readRef } from '../../../utils/lifetimes/readRef';
import { readSegments } from '../../../utils/lifetimes/readSegments';

type Address = Extract<Report, { kind: 'failure' }>['host'];

/**
 * Resolve the report address through its live candidate when present, otherwise through its layout.
 * @param engineState - The engine with the committed lifetime refs.
 * @param state - The committed state.
 * @param id - A representative occurrence of the failing rule's address.
 * @returns The declared address and the reference when the field is live.
 */
export function readFailureAddress(engineState: EngineState, state: State, id: number): Address {
  const live = findLiveTwin(state, id);
  const at = live < 0 ? id : live;
  const ref = live >= 0 ? readRef(engineState, state, at) : -1;
  const edge = readSelection(state, at)?.edge ?? readFacts(engineState, state, at).edge;
  return { path: formatPath(readSegments(engineState, state, at)), edge, ref: ref >= 0 ? engineState.refOf[at] : undefined };
}
