import type { Equation } from '../equations';

/**
 * Identify a declaration independently of its ordinal in the current layout.
 * @param rule - Equation bound to the current holder and target.
 * @returns Equation kind and rank with its bound holder and target addresses.
 */
export function occurrenceIdentity(rule: Equation): readonly unknown[] {
  const target = rule.kind === 'gate' ? rule.branches[0][0]?.field : rule.field;
  const host = rule.kind === 'derived' ? rule.host : rule.field;
  return [rule.kind, rule.order, host.path, target?.path];
}
