/**
 * Observe the native repairs and final publication coordinates of one Solve.
 * @param code - A module from the checked engine bundle
 * @param path - Canonical package-relative module address
 * @returns The same module with observational calls at exact producer sites.
 */
export function instrumentLineageReplay(code: string, path: string): string {
  let observed = code;
  const append = (anchor: string, observation: string) => {
    if (observed.split(anchor).length !== 2) throw new Error(`Missing lineage probe in ${path}: ${anchor}`);
    observed = observed.replace(anchor, () => anchor + '\n' + observation);
  };
  if (path.endsWith('/solve/utils/graph/settleEquations.ts'))
    append('const expressions = readExpressionIndex(input.blueprint);', 'replayProbe.open();');
  if (path.endsWith('/projection/recipes/repairBranchContributions.ts'))
    append('const contribution = project(before);',
      'if (contribution !== before) replayProbe.regenerate(branch.facts.pointer, ordinal);');
  if (path.endsWith('/solve/utils/view/collectSolvedView.ts')) {
    append('const { load } = input;',
      'replayProbe.begin([...input.canonicalBindings?.edits.values() ?? []].flatMap((source) => source && ["/" + source.path.join("/")] || []));');
    append('const segments = Array.from(readReachedChildSegments(priorSegments, changed));',
      'replayProbe.mark(field.pointer, changed.length);');
    append('borrowedCount += liveEnd - live;', 'replayProbe.borrow(field.pointer, until - first);');
  }
  return observed;
}
