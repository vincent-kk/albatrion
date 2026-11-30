import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import type { InstanceId } from '../../types/address';
import type { InjectReturns } from '../../types/reactions';
import type { LineageCounts } from '../../types/solve';
import type { WriteStep } from '../../types/writeStep';
import { StoreOverlay } from './StoreOverlay';
import { applyStepWrite } from './applyStepWrite';
import { recordEvaluations } from './recordEvaluations';
import type { FailedEvaluation } from './recordEvaluations';

/**
 * Apply a layer in merge order and discard every entry of any refused firing.
 * @param step - Working source and output overlay for this layer
 * @param returns - Collected write lists, all evaluated on the same Solve
 * @param lineage - Counts already charged for this layer
 * @param failures - Operation-local failure tracker
 */
export function applyInjectReturns(
  step: WriteStep,
  returns: InjectReturns,
  lineage: ReadonlyMap<InstanceId, LineageCounts>,
  failures: Map<string, FailedEvaluation>,
): void {
  recordEvaluations(failures, returns.evaluations);
  let offset = 0;
  while (offset < returns.writes.length) {
    const { rule } = returns.writes[offset].origin;
    const sources = new StoreOverlay(step.sources);
    const staged = { ...step, sources, applied: step.applied.slice() };
    let refusal: string | undefined;
    while (offset < returns.writes.length) {
      const write = returns.writes[offset];
      const { origin, target } = write;
      if (
        origin.rule.instance !== rule.instance ||
        origin.rule.declaration !== rule.declaration
      )
        break;
      offset++;
      if (refusal !== undefined) continue;
      if (
        !applyStepWrite(staged, write, lineage.get(rule.instance) ?? new Map())
      )
        refusal =
          origin.address ??
          ('segments' in target ? target.segments.join('/') : '');
    }
    if (refusal === undefined) {
      sources.flush((slot, source) => step.sources.set(slot, source));
      step.applied.push(...staged.applied.slice(step.applied.length));
      continue;
    }
    const path = step.baseline.fields.get(rule.instance)?.context.dataPath;
    recordEvaluations(failures, [
      {
        ...rule,
        error: new SchemaFormError(
          FormErrorCode.InjectTargetMissing,
          'Injection target missing',
          {
            path: refusal,
            sourcePath: path,
            schemaPath: rule.schemaPath,
            cause: refusal,
          },
        ),
      },
    ]);
  }
}
