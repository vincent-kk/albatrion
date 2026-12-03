import type { Declaration } from '../declarations';

/**
 * Identify a declaration independently of its ordinal in the current layout.
 * @param rule - Declaration bound to the current holder and target.
 * @returns Identity including the selected candidate lifetimes and bound address.
 */
export function occurrenceIdentity(rule: Declaration): readonly unknown[] {
  const target = rule.kind === 'gate' ? rule.branches[0][0]?.field : rule.field;
  const host = rule.kind === 'derived' ? rule.host : rule.field;
  return [
    rule.kind,
    rule.order,
    host.path,
    host.slot.id,
    host.slot.instance,
    target?.path,
    target?.slot.id,
    target?.slot.instance,
  ];
}
