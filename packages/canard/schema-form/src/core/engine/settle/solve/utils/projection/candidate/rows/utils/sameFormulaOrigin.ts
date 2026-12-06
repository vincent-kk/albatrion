import type { FormulaOrigin } from '../../../../../types/arrayProjection';

/**
 * Compare the authored supplier of two exact model references.
 * @param prior - Earlier supplying formula including its authored order
 * @param next - Current supplying formula from selected declarations
 * @returns Whether both select the same origin or both have none.
 */
export function sameFormulaOrigin(prior: FormulaOrigin | undefined, next: FormulaOrigin | undefined): boolean {
  return prior === next || (prior?.pointer === next?.pointer &&
    prior?.declaration === next?.declaration && prior?.order === next?.order);
}
