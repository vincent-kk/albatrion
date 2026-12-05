import { compareDeclarations } from '../../selection/compareDeclarations';
import type { FieldGateTargets } from './fieldGateTargets';

/**
 * Append a field's incidences to a register shared with preceding targets.
 * @param aggregate - Work owned by this layout's aggregate
 * @param contribution - Cached local contribution that must remain unchanged
 */
export function mergeFieldGateTargets(
  aggregate: FieldGateTargets,
  contribution: FieldGateTargets,
): void {
  aggregate.enclosingScopes.push(...contribution.enclosingScopes);
  if (contribution.hasUnlistedProjectionTargets)
    aggregate.hasUnlistedProjectionTargets = true;
  for (const facet of [
    'targets', 'rawTargets', 'typeTargets', 'readingTargets', 'defaultTargets',
  ] as const)
    for (const target of contribution[facet]) aggregate[facet].add(target);
  if (contribution.strategyTargets)
    for (const target of contribution.strategyTargets)
      (aggregate.strategyTargets ??= new Set()).add(target);
  if (
    contribution.reportingDeclaration &&
    (!aggregate.reportingDeclaration ||
      compareDeclarations(contribution.reportingDeclaration, aggregate.reportingDeclaration) < 0)
  )
    aggregate.reportingDeclaration = contribution.reportingDeclaration;
}
