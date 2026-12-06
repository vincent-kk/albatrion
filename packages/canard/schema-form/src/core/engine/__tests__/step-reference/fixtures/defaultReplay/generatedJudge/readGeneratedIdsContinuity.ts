/**
 * Read whether each node hands out a new selected declaration IDs object.
 * @param selectedIds - Per step, the captured IDs-object number for each node
 * @returns Per step and node, absence, continuity, or a new object
 */
export function readGeneratedIdsContinuity(
  selectedIds: readonly (readonly (number | undefined)[])[],
): ('absent' | 'same' | 'new')[][] {
  const last: (number | undefined)[] = [];
  return selectedIds.map((step) => step.map((id, node) => {
    const before = last[node];
    last[node] = id;
    return id === undefined ? 'absent' : id === before ? 'same' : 'new';
  }));
}
