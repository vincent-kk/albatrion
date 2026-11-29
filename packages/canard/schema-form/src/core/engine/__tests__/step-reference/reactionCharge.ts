import type { Field, Lineage, Member } from './types';

/**
 * Inspect a reaction's next charge without consuming it before budget admission.
 * @param field - The live occurrence of the reacting declaration.
 * @param declaration - Identity shared by all occurrences of the authored rule.
 * @param counts - The operation's charges, including detached rules.
 * @param inherited - Counts of the effective writes that also created this demand.
 * @returns Detection details and a way to spend the charge and carry its lineage.
 */
export function reactionCharge(
  field: Field,
  declaration: number,
  counts: Map<string, number>,
  inherited?: Lineage,
) {
  const { instance, lineage } = field.slot;
  const key = instance + ':' + declaration;
  const count =
    Math.max(
      counts.get(key) ?? 0,
      lineage.get(declaration) ?? 0,
      inherited?.get(declaration) ?? 0,
    ) + 1;
  const member: Member = { path: field.path, instance, declaration };
  return {
    count,
    member,
    /** Consume the inspected charge and return the ancestry of its writes. */
    spend(): Lineage {
      counts.set(key, count);
      const next = new Map(lineage);
      if (inherited)
        for (const [rule, charge] of inherited)
          next.set(rule, Math.max(next.get(rule) ?? 0, charge));
      return next.set(declaration, count);
    },
  };
}
