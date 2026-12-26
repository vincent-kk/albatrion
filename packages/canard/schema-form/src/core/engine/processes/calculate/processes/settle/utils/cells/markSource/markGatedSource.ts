import type { State } from '../../../../../structures/state/types/state';
import { enqueueRawReaders } from '../../selections/enqueueRawReaders';
import { enqueueStoredHostReaders } from '../../selections/enqueueStoredHostReaders';
import { markSource } from '../markSource';

/** Wake reachable raw and enclosing host readers before journaling the source. */
export function markGatedSource(state: State, at: number): void {
  if (state.template[at]?.rawReaders) enqueueRawReaders(state, at);
  if (state.graph.hasStoredHostReaders) enqueueStoredHostReaders(state, at);
  markSource(state, at);
}
