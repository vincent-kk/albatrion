import { sameModelValue } from '../../../../../utils/readings/sameModelValue';
import type { BoundFlag } from '../../../../types/boundFlag';
import type { BoundGate } from '../../../../types/boundGate';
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
  if (previous.kind === 'derived' || previous.kind !== next.kind ||
    !sameModelValue(readAdmissionKeys(previous.rule), readAdmissionKeys(next.rule)))
    return false;
  if (previous.kind === 'flag' || next.kind === 'flag')
    return previous.rule.host === next.rule.host;
  return previous.rule.rawTarget === next.rule.rawTarget &&
    previous.rule.readsStoredHost === next.rule.readsStoredHost &&
    sameModelValue(
      [
        [...previous.rawTargets], [...previous.typeTargets],
        [...(previous.strategyTargets ?? [])], [...previous.readingTargets], [...previous.defaultTargets],
      ],
      [
        [...next.rawTargets], [...next.typeTargets],
        [...(next.strategyTargets ?? [])], [...next.readingTargets], [...next.defaultTargets],
      ],
    );
}

/**
 * Read the decision keys a decision writer's admission consumes.
 * @param rule - Bound gate or flag
 * @returns Shared alternatives' keys, or the direct prerequisites' keys
 */
function readAdmissionKeys(rule: BoundGate | BoundFlag): readonly string[] {
  return [...(rule.admission?.dependencyKeys ?? rule.prerequisites.map(({ key }) => key))];
}
