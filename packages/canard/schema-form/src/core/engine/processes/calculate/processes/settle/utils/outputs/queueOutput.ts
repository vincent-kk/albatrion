import type { State } from '../../../../structures/state/types/state';

/**
 * Queue a container some rule reads for the next publication, with the child it has to be repaired for. A publication
 * trusts every place that is not named here, so whoever changes what the container shows calls this.
 * @param state - The state; `publishQueue` and `changedPlaces` gain the container.
 * @param id - The container.
 * @param child - The child whose place may have changed, or the container itself where its own shape may have, or where
 *   nothing read it until now: it is built in full then.
 */
export function queueOutput(state: State, id: number, child: number): void {
  const { publishQueue, changedPlaces } = state.work;
  publishQueue.add(id);
  const places = changedPlaces.get(id);
  if (places === undefined) changedPlaces.set(id, new Set([child]));
  else places.add(child);
}
