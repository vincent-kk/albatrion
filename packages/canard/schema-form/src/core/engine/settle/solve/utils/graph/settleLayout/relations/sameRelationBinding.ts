import { sameModelValue } from '../../../../../utils/readings/sameModelValue';
import type { Equation } from '../../../../types/equation';

/**
 * Check whether a rebound occurrence has the same reader and writer incidences.
 * @param previous - Earlier bound occurrence aligned by declaration key
 * @param next - Occurrence in the installed layout
 * @returns Whether the relation can preserve its registrations
 */
export function sameRelationBinding(previous: Equation, next: Equation): boolean {
  if (
    !sameModelValue(previous.rule.reads, next.rule.reads) ||
    !sameModelValue([...previous.targets], [...next.targets])
  ) return false;
  if (previous.kind === 'derived' && next.kind === 'derived')
    return previous.rule.pointer === next.rule.pointer &&
      sameModelValue(previous.rule.source.path, next.rule.source.path);
  if (previous.kind !== 'gate' || next.kind !== 'gate') return false;
  return previous.rule.rawTarget === next.rule.rawTarget &&
    previous.rule.readsStoredHost === next.rule.readsStoredHost &&
    sameModelValue(
      [
        [...(previous.rule.admission?.dependencyKeys ?? previous.rule.prerequisites.map(({ key }) => key))],
        [...previous.rawTargets], [...previous.typeTargets],
        [...(previous.strategyTargets ?? [])], [...previous.readingTargets], [...previous.defaultTargets],
      ],
      [
        [...(next.rule.admission?.dependencyKeys ?? next.rule.prerequisites.map(({ key }) => key))],
        [...next.rawTargets], [...next.typeTargets],
        [...(next.strategyTargets ?? [])], [...next.readingTargets], [...next.defaultTargets],
      ],
    );
}
