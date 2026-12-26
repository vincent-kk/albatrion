import { readAddress } from '../readAddress';
import type { Derived, Field } from '../types';

/**
 * Address one potentially selected formula on a concrete occurrence.
 * @param field - Runtime field to compute and the origin of any member watches.
 * @param derived - Formula from the base or a gate.
 * @returns Declaration with absolute input addresses.
 * @throws If a compiled member formula has no group in the runtime layout.
 */
export function bindDerived(field: Field, derived: Derived) {
  const { element, expression } = derived;
  const host = element
    ? field.parent?.children.find(
        (sibling) =>
          sibling.name === element.group && sibling.template.virtualMembers,
      )
    : field;
  if (!host) throw new Error('Missing virtual formula host at ' + field.path);
  const argumentCount = element?.argumentCount ?? expression.paths.length;
  const reads = expression.paths
    .slice(0, argumentCount)
    .map((path) => readAddress(host.path, path));
  for (const path of expression.paths.slice(argumentCount)) {
    const address = readAddress(field.path, path);
    if (!reads.includes(address)) reads.push(address);
  }
  return {
    kind: 'derived' as const,
    field,
    host,
    order: derived.order,
    derived,
    changes: [field],
    reads,
  };
}
