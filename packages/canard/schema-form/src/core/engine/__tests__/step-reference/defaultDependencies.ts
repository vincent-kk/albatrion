import { arrayReadScopes } from './arrayReadScopes';
import { affectsDefaultReading } from './defaultDependencies/affectsDefaultReading';
import type { initialSources } from './initialSources';
import type { Solved } from './solve';
import type { Field } from './types';

/**
 * Resolve the Solve inputs of each pending place's candidacy and proposal.
 * @param fields - Complete layout used to locate enclosing array masks.
 * @param pending - Unmarked appearance opportunities, including latent fields.
 * @param solved - The current Solve, supplying the bound equations and predecessors.
 * @param load - Protection and formula deferral during a load.
 * @returns Default-capable fields and their transitive input paths.
 */
export function defaultDependencies(
  fields: readonly Field[],
  pending: readonly Field[],
  solved: Solved,
  load: ReturnType<typeof initialSources> | undefined,
): ReadonlyMap<string, ReadonlySet<string>> {
  const { rules, graph, projection } = solved;
  const scopes = arrayReadScopes(fields);
  const defaultTargets = new Set<string>();
  for (const rule of rules)
    if (rule.kind === 'gate')
      for (const { field, facets } of rule.branches.flat())
        if (facets.defaultValue !== undefined) defaultTargets.add(field.path);

  const inputsByTarget = new Map<string, Set<string>>();
  for (const field of pending) {
    const { path } = field;
    if (
      field.template.base.defaultValue === undefined &&
      !defaultTargets.has(path)
    )
      continue;
    const upstream = new Set(
      graph.flatMap(({ members }, index) =>
        members.some((member) =>
          affectsDefaultReading(rules[member], path, scopes.get(path), (target) =>
            load?.covers(target.path) === true &&
            projection.selected.get(target.slot.id)?.defaultValue !== undefined,
          ),
        )
          ? [index]
          : [],
      ),
    );
    const inputs = new Set<string>();
    for (const predecessor of upstream) {
      const source = graph[predecessor];
      for (const parent of source.predecessors) upstream.add(parent);
      for (const member of source.members)
        for (const read of rules[member].reads)
          if (read !== '@') inputs.add(read);
    }
    inputsByTarget.set(path, inputs);
  }
  return inputsByTarget;
}
