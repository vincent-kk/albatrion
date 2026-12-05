import type { BorrowedRunReading } from '../BorrowedRunReading';
import type { BlueprintExpression } from '../../../../../blueprint';
import type { ModelValue } from '../../../../types/modelData';
import type { PublicationField } from '../../projection/publication/PublicationField';
import type { FlagEvaluator } from '../createFlagEvaluator';

/**
 * Keep only completed observation data in the selected version.
 * @param captures - Closure-free native occurrence tree
 * @param rootValue - This version's exact public root
 * @param expressions - Published departure expressions
 * @param readFlag - Detached completed flag values
 * @param spans - Current live rank intervals whose rows contain reusable payloads
 * @param remaining - Number of borrowed payloads that can be observed
 * @returns Data for observation after the working projection closes.
 */
export function createBorrowedObservations(
  captures: ReadonlyMap<string, PublicationField> | undefined,
  rootValue: ModelValue,
  expressions: ReadonlyMap<string, BlueprintExpression>,
  readFlag: FlagEvaluator['read'],
  spans: readonly BorrowedRunReading[],
  remaining: number,
) {
  return { captures, rootValue, expressions, readFlag, spans, remaining };
}
