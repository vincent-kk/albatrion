import { removeUndefined } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../../../../structures/state/constants/copyRemoveUndefinedOptions';
import type { InjectionWrite } from '../../../../../structures/state/types/injectionState';
import type { State } from '../../../../../structures/state/types/state';
import { readTypedPath } from '../../../../../structures/state/utils/address/readTypedPath';
import type { Proposal } from '../../types/proposal';
import type { WaveRequests } from '../observe/observeRules';
import { reportMissingTarget } from '../request/reportMissingTarget';
import { installProposal } from './installProposal';
import { createNode } from './proposal/createNode';
import { foldWrite } from './proposal/foldWrite';
import { listTouches } from './proposal/listTouches';

/**
 * Fold the requests of a wave into one proposal, then combine it once with what is protected and install it. Protecting
 * at every entry would hide from a later entry what an earlier one proposed. A position beyond the end its list has in
 * the proposal is reported, also when a protected list is longer.
 * @param state - The state in the reaction phase; journals the sources and lists the writes that changed something.
 * @param requests - The requests, all read from the form the wave started with.
 * @throws BudgetError when a value reaches past the structure limit.
 */
export function proposeWave(
  state: State,
  { derived, injected }: WaveRequests,
): void {
  const root = createNode('field', 0);
  const proposal: Proposal = { root, copies: new WeakSet() };
  for (const [id, value] of derived)
    foldWrite(state, proposal, readTypedPath(state, id).map(String), value);
  for (const write of injected) {
    const names = [...write.path.map(String), ...write.below];
    const value = removeUndefined(write.value, COPY_REMOVE_UNDEFINED_OPTIONS);
    if (!foldWrite(state, proposal, names, value, write))
      reportMissingTarget(state, write);
  }
  const touched = new Map<InjectionWrite, number>();
  installProposal(state, root, touched);
  const applied = listTouches(injected, touched);
  // A list spread into the arguments of a call fails beyond some 100,000 entries.
  for (const touch of applied) state.injections!.applied.push(touch);
  if (state.instrument) state.instrument.injected += applied.length;
}
