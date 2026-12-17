import type { State } from '../../../../structures/state/types/state';
import { isRunMember } from './isRunMember';

/**
 * Finds the loop component of an occurrence (MODEL 222): the members of a loop inside one graph, or for a
 * cross-array loop its run members in G before the array, the items' Y in position order, then G after the array.
 * @param state - The mounted state; read only.
 * @param occurrence - An occurrence that is a member of a loop or of a cross-array loop.
 * @returns `at`, the occurrence that identifies the run (the first member, or the array) so a revision runs it once;
 * `ids`, the members evaluated in sweep order; `boxes`, the containers produced between sweeps (empty for a loop
 * inside one graph).
 */
export function findComponent(
  state: State,
  occurrence: number,
): { at: number; ids: number[]; boxes: number[] } {
  const template = state.template[occurrence];
  const localIndex = state.local[occurrence];
  const instanceMap = state.instanceMap[occurrence];
  const crossRegionLoop = template.xmember[localIndex];
  if (crossRegionLoop === null) {
    const ids = template.loops[template.loopOf[localIndex]].map((loopMember) => instanceMap[loopMember]);
    return { at: ids[0], ids, boxes: [] };
  }
  const arrayOccurrence = template === crossRegionLoop.template ? state.parent[instanceMap[0]] : instanceMap[crossRegionLoop.array];
  const gm = state.instanceMap[arrayOccurrence];
  const innerArrayOccurrence = crossRegionLoop.array;
  const ids: number[] = [];
  const boxes: number[] = [];
  for (const outerMember of crossRegionLoop.outerMembers) if (outerMember < innerArrayOccurrence && isRunMember(crossRegionLoop.graph.kind[outerMember])) ids.push(gm[outerMember]);
  for (const item of state.items[arrayOccurrence]!) {
    const im = state.instanceMap[item];
    for (const innerMember of crossRegionLoop.innerMembers) (isRunMember(crossRegionLoop.template.kind[innerMember]) ? ids : boxes).push(im[innerMember]);
  }
  for (const outerMember of crossRegionLoop.outerMembers)
    if (!isRunMember(crossRegionLoop.graph.kind[outerMember])) boxes.push(gm[outerMember]);
    else if (outerMember > innerArrayOccurrence) ids.push(gm[outerMember]);
  return { at: arrayOccurrence, ids, boxes };
}
