/**
 * For each step and each node ever created, whether the node hands out the same ids object as at its previous step.
 * @param selectedIds - The handed-out ids identity channel: per step, one number per node, or undefined
 * @returns Per step, per node, `same`, `new` or `absent`
 */
export function readIdsContinuity(selectedIds: readonly (readonly (number | undefined)[])[]): string[][] {
  const last: (number | undefined)[] = [];
  return selectedIds.map((row) => row.map((number, node) => {
    const before = last[node];
    last[node] = number;
    return number === undefined ? 'absent' : number === before ? 'same' : 'new';
  }));
}
