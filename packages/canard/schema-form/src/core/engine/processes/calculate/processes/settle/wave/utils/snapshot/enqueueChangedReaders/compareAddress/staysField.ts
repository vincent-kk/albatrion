import { LEAF } from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../../structures/state/types/state';
import { excludesContainer } from '../../../../../../../structures/state/utils/readings/excludesContainer';
import { readWhole } from '../../../../../../../structures/state/utils/readings/readWhole';
import { findLiveTwin } from '../../../../../../../structures/state/utils/selections/findLiveTwin';

/**
 * Tell whether the same field shows as in the snapshot and can still read a value of its own kind, or still cannot. One that
 * shows an object or a list whole, before or now, does not stay: what is read below it is a part of that value.
 */
export function staysField(state: State, slot: number, live: number): boolean {
  const { snapshot } = state;
  if (live < 0 || live !== findLiveTwin(snapshot, slot)) return false;
  const isLeaf = state.kind[live] === LEAF;
  // What `readUndivided` tells of both, read here because every field that a wave reached is compared.
  const now = isLeaf ? state.solved[live] : readWhole(state, live, state.stored[slot]);
  const before = isLeaf ? snapshot.solved[live] : readWhole(snapshot, live, snapshot.stored[slot]);
  const holdsParts =
    (typeof now === 'object' && now !== null) ||
    (typeof before === 'object' && before !== null);
  if (holdsParts) return false;
  return (
    isLeaf ||
    excludesContainer(state, live) === excludesContainer(snapshot, live)
  );
}
