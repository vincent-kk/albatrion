import type { Field, Lineage, Member } from './types';

/**
 * Inspect a reaction's next charge without consuming it before budget admission.
 * @param field - The live occurrence of the reacting declaration.
 * @param declaration - Identity shared by all occurrences of the authored rule.
 * @param counts - The operation's charges, including detached rules.
 * @returns Detection details and a way to spend the charge and carry its lineage.
 */
export function reactionCharge(
  field: Field,
  declaration: number,
  counts: Map<string, number>,
) {
  const { instance, lineage } = field.slot;
  const key = instance + ':' + declaration;
  const count =
    Math.max(counts.get(key) ?? 0, lineage.get(declaration) ?? 0) + 1;
  const member: Member = { path: field.path, instance, declaration };
  return {
    count,
    member,
    /** Consume the inspected charge and return the ancestry of its writes. */
    spend(): Lineage {
      counts.set(key, count);
      return new Map(lineage).set(declaration, count);
    },
  };
}
