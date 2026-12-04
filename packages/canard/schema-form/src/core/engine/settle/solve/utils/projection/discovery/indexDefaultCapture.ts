import type { ProjectedField } from '../../../types/projectedField';
import { readSelectedDefault } from '../../selection/readSelectedDefault';
import { defaultCapturePaths } from './defaultCapturePaths';

/**
 * Index public candidate paths when their contribution version is closed.
 * @param field - Current field with its ordered public children already indexed
 * @param defaults - Public branches exposing a default without load protection
 * @param load - Public branches exposing a default or a protected formula
 */
export function indexDefaultCapture(
  field: ProjectedField,
  defaults: readonly ProjectedField[] | undefined,
  load: readonly ProjectedField[] | undefined,
): void {
  const isPhysical = field.template.kind !== 'virtual';
  const hasPotentialDefault = isPhysical && field.declarations.some(
    (declaration) => readSelectedDefault([declaration])?.value !== undefined,
  );
  const hasOrdinaryCandidate = defaults !== undefined || hasPotentialDefault ||
    field.defaultChoice?.rule.value !== undefined;
  if (hasOrdinaryCandidate || load || (isPhysical && field.derivedChoice?.value !== undefined))
    defaultCapturePaths.set(field, { hasPotentialDefault, defaults, load, hasOrdinaryCandidate });
}
