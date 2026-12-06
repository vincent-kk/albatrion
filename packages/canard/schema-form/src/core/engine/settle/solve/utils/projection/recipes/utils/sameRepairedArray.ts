import type { ArrayProjection } from '../../../../types/arrayProjection';
import { sameFormulaOrigin } from '../../candidate/rows/utils/sameFormulaOrigin';

/**
 * @param prior - Earlier array's requested and available coordinates
 * @param next - Current array's requested and available coordinates
 * @returns Whether the repair keeps ordered positions and the supplying declaration.
 */
export function sameRepairedArray(prior: ArrayProjection | undefined, next: ArrayProjection | undefined): boolean {
  return prior === next || (!!prior && !!next && prior.boundLength === next.boundLength &&
    prior.requestedLength === next.requestedLength && prior.hasRepeatedItems === next.hasRepeatedItems &&
    sameFormulaOrigin(prior.origin, next.origin));
}
