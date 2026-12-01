import { arrayReadScopes } from './arrayReadScopes';
import { affectsDefaultReading } from './defaultDependencies/affectsDefaultReading';
import { selectsDefaultAt } from './defaultDependencies/selectsDefaultAt';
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
  load:
    | Pick<ReturnType<typeof initialSources>, 'covers' | 'forReadings'>
    | undefined,
): ReadonlyMap<string, ReadonlySet<string>> {
  const { rules, edges, projection } = solved;
  const scopes = arrayReadScopes(fields);
  const initial = load?.forReadings(projection.readings);
  const heldLoadFormulas = rules.map(
    (rule) =>
      rule.kind === 'derived' &&
      load?.covers(rule.field.path) === true &&
      (projection.selected.get(rule.field.slot.id)?.defaultValue !==
        undefined ||
        (projection.selected.get(rule.field.slot.id)?.derived !== undefined &&
          initial?.owns(rule.field.path) === true)),
  );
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
      rules.flatMap((rule, index) =>
        !heldLoadFormulas[index] &&
        affectsDefaultReading(rule, path, scopes.get(path))
          ? [index]
          : [],
      ),
    );
    const inputs = new Set<string>();
    for (const predecessor of upstream) {
      const rule = rules[predecessor];
      if (!heldLoadFormulas[predecessor])
        for (const read of rule.reads) if (read !== '@') inputs.add(read);
      for (const parent of edges[predecessor])
        if (
          !heldLoadFormulas[predecessor] ||
          selectsDefaultAt(rules[parent], rule.field.path)
        )
          upstream.add(parent);
    }
    inputsByTarget.set(path, inputs);
  }
  return inputsByTarget;
}
