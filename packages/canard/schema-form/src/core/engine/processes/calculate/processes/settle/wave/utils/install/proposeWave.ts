import { removeUndefined } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../../../../structures/state/constants/copyRemoveUndefinedOptions';
import type { InjectionWrite } from '../../../../../structures/state/types/injectionState';
import type { State } from '../../../../../structures/state/types/state';
import { readTypedPath } from '../../../../../structures/state/utils/address/readTypedPath';
import { findRoot } from '../../../../../structures/state/utils/selections/findRoot';
import type { Proposal, Touches } from '../../types/proposal';
import type { WaveRequests } from '../observe/observeRules';
import { reportMissingTarget } from '../request/reportMissingTarget';
import { installProposal } from './installProposal';
import { createNode } from './proposal/createNode';
import { foldWrite } from './proposal/foldWrite';
import { listEffective } from './proposal/listEffective';
import { resolveTarget } from './proposal/resolveTarget';

/**
 * Fold the requests of a wave into one proposal, then combine it once with what is protected and install it. Protecting
 * at every entry would hide from a later entry what an earlier one proposed. An entry whose names lead nowhere just before
 * it is written is reported, and so is a position beyond the end its list has in the proposal, also when a protected list is
 * longer.
 * @param state - The state in the reaction phase; journals the sources and lists the writes that changed something.
 * @param requests - The requests, all read from the form the wave started with.
 * @throws BudgetError when a value reaches past the structure limit.
 */
export function proposeWave(
  state: State,
  { derived, injected }: WaveRequests,
): void {
  const root = createNode('field', findRoot(state));
  const proposal: Proposal = {
    root,
    copies: new WeakSet(),
    fresh: new WeakSet(),
  };
  for (const [id, value] of derived)
    foldWrite(state, proposal, readTypedPath(state, id), value);
  const folded: InjectionWrite[] = [];
  for (const write of injected) {
    const names = [...write.path.map(String), ...write.below];
    const path = resolveTarget(state, root, names);
    const value = removeUndefined(write.value, COPY_REMOVE_UNDEFINED_OPTIONS);
    if (path && foldWrite(state, proposal, path, value, write))
      folded.push(write);
    else reportMissingTarget(state, write);
  }
  const touched: Touches = new Map(
    listEffective(folded).map((write) => [write, undefined]),
  );
  state.work.freshObjects = proposal.fresh;
  installProposal(state, root, { touches: touched, fresh: proposal.fresh });
  const { appliedWrites } = state.injections!;
  const before = appliedWrites.length;
  for (const [{ path, below, owner }, count] of touched)
    if (count !== undefined)
      appliedWrites.push({ path: [...path, ...below].slice(0, count), owner });
  if (state.instrument) state.instrument.injected += appliedWrites.length - before;
}
