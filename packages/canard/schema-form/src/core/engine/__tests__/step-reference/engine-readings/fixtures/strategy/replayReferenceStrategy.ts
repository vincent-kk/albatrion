import { isRenderTerminal } from '@/schema-form/helpers/schemaIdentity';

import { referenceAction } from '../../../../differential-probe/reference/referenceAction';
import { ajvConditionProvider } from '../../../ajvConditionProvider';
import { compileSchema } from '../../../compileSchema';
import { step } from '../../../step';
import type { Result, State, TerminalVerdict } from '../../../types';
import { isStrategyBatch } from './isStrategyBatch';
import { readReferenceStrategy } from './readReferenceStrategy';
import { readStrategyWarnings } from './readStrategyWarnings';
import type { StrategyHistory, StrategyMode, StrategyOperation } from './types';

/** Each mode owns a condition predicate cache. */
const conditionProviders = {
  public: ajvConditionProvider(),
  selected: ajvConditionProvider(),
} satisfies Record<StrategyMode, ReturnType<typeof ajvConditionProvider>>;

/**
 * Play every reference operation independently, even when production refuses construction.
 * @param form - Authored history with its initial source.
 * @param mode - Fixture mode whose mount verdict is mirrored here.
 * @returns Ordered deliveries with precise member and endpoint readings.
 */
export function replayReferenceStrategy(
  form: StrategyHistory,
  mode: StrategyMode,
) {
  const verdicts = new Map<string, boolean>();
  const terminalVerdict: TerminalVerdict = (schema, path) => {
    if (!verdicts.has(path))
      verdicts.set(path, isRenderTerminal(schema) === true);
    return verdicts.get(path) === true;
  };
  const fixtures = {
    conditionProvider: conditionProviders[mode],
    terminalVerdict,
  };
  const template = compileSchema(
    form.schema,
    fixtures.conditionProvider,
    terminalVerdict,
  );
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
        fixtures,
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
          fixtures,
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
