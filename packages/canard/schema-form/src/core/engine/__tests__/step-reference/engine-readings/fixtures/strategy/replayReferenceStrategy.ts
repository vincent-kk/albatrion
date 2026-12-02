import { referenceAction } from '../../../../differential-probe/reference/referenceAction';
import { ajvConditionProvider } from '../../../ajvConditionProvider';
import { compileSchema } from '../../../compileSchema';
import { step } from '../../../step';
import type { Result, State } from '../../../types';
import { isStrategyBatch } from './isStrategyBatch';
import { readReferenceStrategy } from './readReferenceStrategy';
import { readStrategyWarnings } from './readStrategyWarnings';
import type { StrategyHistory, StrategyOperation } from './types';

/** Schema predicate provider shared by the independent reference mounts. */
const switches = { conditionProvider: ajvConditionProvider() };

/**
 * Play every reference operation independently, even when production refuses construction.
 * @param form - Authored history with its initial source.
 * @returns Ordered deliveries with precise member and endpoint readings.
 */
export function replayReferenceStrategy(form: StrategyHistory) {
  const template = compileSchema(form.schema, switches.conditionProvider);
  let state: State | undefined;
  let identities = new Map<number, string>();
  const operations: readonly StrategyOperation[] = [
    { kind: 'load', value: form.data, context: form.context },
    ...form.operations,
  ];
  return operations.map((operation) => {
    const entry = state;
    const entryIdentities = identities;
    const isBatch = isStrategyBatch(operation);
    const members = isBatch ? operation.writes : [operation];
    const steps = members.map((member) => {
      const previous = state;
      const result: Result = step(
        form.schema,
        previous,
        referenceAction(member),
        switches,
      );
      state = result.state;
      const reading = readReferenceStrategy(
        result,
        identities,
        template,
        form.metadataPaths,
      );
      identities = reading.identities;
      return {
        ...reading,
        result,
        callArguments: form.takeCalls?.() ?? [],
        warnings: readStrategyWarnings([], previous, result, member).reference,
      };
    });
    const final = isBatch
      ? step(
          form.schema,
          entry,
          { kind: 'batch', writes: members.map(referenceAction) },
          switches,
        )
      : steps[0].result;
    const delivered = isBatch
      ? readReferenceStrategy(
          final,
          entryIdentities,
          template,
          form.metadataPaths,
        )
      : steps[0];
    if (isBatch) form.takeCalls?.();
    return { operation, entry, steps, final, delivered };
  });
}
