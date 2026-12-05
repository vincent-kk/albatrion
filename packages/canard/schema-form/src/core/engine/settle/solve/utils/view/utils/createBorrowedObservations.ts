import type { BlueprintExpression } from '../../../../../blueprint';
import type { FormContext } from '../../../../types/modelData';
import type { FieldReading } from '../../../../types/solvedState';
import type { ProjectedField } from '../../../types/projectedField';
import type { BorrowedRunReading } from '../BorrowedRunReading';
import type { CheckpointReadings } from '../CheckpointReadings';
import type { FlagEvaluator } from '../createFlagEvaluator';
import { readBorrowedPublishedField } from './readBorrowedPublishedField';
import { readPublicationInterval } from './readPublicationInterval';

/**
 * Keep only the owned projection and the fact readers of the completed version.
 * @param root - Native projected values of the selected view
 * @param context - Form context of this version, without a working Solve input
 * @param expressions - Authored departure expressions
 * @param readFlag - Order-complete lookup of this view's presentation results
 * @param borrowed - Borrowed occurrence readers over selected intervals
 * @param remaining - Number of forwarded payloads to observe
 * @returns Observation state that is released when the last borrowed reading is bound.
 */
export function createBorrowedObservations(
  root: ProjectedField,
  context: FormContext,
  expressions: ReadonlyMap<string, BlueprintExpression>,
  readFlag: FlagEvaluator['read'],
  borrowed: readonly BorrowedRunReading[],
  remaining: number,
) {
  return {
    remaining,
    observed: new WeakSet<FieldReading>(),
    read(reading: FieldReading, position: number, fields: CheckpointReadings, local: boolean) {
      const interval = readPublicationInterval(borrowed, position);
      return interval && readBorrowedPublishedField(
        reading, root, context, fields, expressions, readFlag, local, interval.read(position),
      );
    },
  };
}
