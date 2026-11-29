import { components } from './components';
import { declarations } from './declarations';
import type { Field } from './types';
import { withVirtualDependencies } from './withVirtualDependencies';

/**
 * Resolve the paths each selectable default reads through the Solve graph.
 * @param fields - Current layout, including latent fields.
 * @returns Default target pointers and the transitive paths that can affect selection.
 */
export function defaultDependencies(
  fields: Field[],
): ReadonlyMap<string, ReadonlySet<string>> {
  const rules = withVirtualDependencies(declarations(fields), fields);
  const groups = components(rules, fields);
  const inputsByTarget = new Map<string, Set<string>>();
  for (const [index, group] of groups.entries()) {
    const targets = group.members.flatMap((member) => {
      const rule = rules[member];
      return rule.kind === 'gate'
        ? rule.branches
            .flat()
            .filter((patch) => patch.facets.defaultValue !== undefined)
            .map(({ field }) => field.path)
        : [];
    });
    if (targets.length === 0) continue;
    const upstream = new Set([index]);
    const inputs = new Set<string>();
    for (const predecessor of upstream) {
      const source = groups[predecessor];
      for (const parent of source.predecessors) upstream.add(parent);
      for (const member of source.members)
        for (const path of rules[member].reads) inputs.add(path);
    }
    for (const target of targets) {
      const current = inputsByTarget.get(target) ?? new Set<string>();
      for (const path of inputs) current.add(path);
      inputsByTarget.set(target, current);
    }
  }
  return inputsByTarget;
}
