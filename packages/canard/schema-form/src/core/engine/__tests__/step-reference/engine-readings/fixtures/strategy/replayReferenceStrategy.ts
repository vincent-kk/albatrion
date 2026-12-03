import { isRenderTerminal } from '@/schema-form/helpers/schemaIdentity';

import { referenceAction } from '../../../../differential-probe/reference/referenceAction';
import { readReferenceBudgets } from '../../../../fixtures/readReferenceBudgets';
import { referenceAction } from '../../../../differential-probe/reference/referenceAction';
import { ajvConditionProvider } from '../../../ajvConditionProvider';
import { compileSchema } from '../../../compileSchema';
import { step } from '../../../step';
import type { Result, State, TerminalVerdict } from '../../../types';
import { alignReferenceLoadIdentities } from './alignReferenceLoadIdentities';
import { isStrategyBatch } from './isStrategyBatch';
import { readReferenceStrategy } from './readReferenceStrategy';
import { readReferenceWarnings } from './readReferenceWarnings';
import type { StrategyHistory, StrategyOperation } from './types';

/** Reuse compiled conditions across reference histories. */
const conditionProvider = ajvConditionProvider();

/**
 * Play every reference operation independently, even when production refuses construction.
 * @param form - Authored history with its initial source.
 * @returns Ordered deliveries with precise member and endpoint readings.
 */
export function replayReferenceStrategy(form: StrategyHistory) {
  const verdicts = new Map<string, boolean>();
  const terminalVerdict: TerminalVerdict = (schema, path) => {
    if (!verdicts.has(path))
      verdicts.set(path, isRenderTerminal(schema) === true);
    return verdicts.get(path) === true;
  };
  const fixtures = {
    conditionProvider,
    terminalVerdict,
  };
  const template = compileSchema(
    form.schema,
    fixtures.conditionProvider,
    terminalVerdict,
  );
  let state: State | undefined;
  let identities = new Map<number, string>();
  let marks: ReadonlyMap<number, boolean> = new Map();
  const operations: readonly StrategyOperation[] = [
    { kind: 'load', value: form.data, context: form.context },
    ...form.operations,
  ];
  return operations.map((operation) => {
    const entry = state;
    let entryIdentities = identities;
    const isBatch = isStrategyBatch(operation);
    const members = isBatch ? operation.writes : [operation];
    const steps = members.map((member) => {
      const previous = state;
      const action = referenceAction(member);
      const isLoad = 'kind' in action && action.kind === 'load';
      const result: Result = step(form.schema, previous, action, fixtures);
      state = result.state;
      if (isLoad) {
        identities = alignReferenceLoadIdentities(previous, result, identities);
        entryIdentities = alignReferenceLoadIdentities(
          previous,
          result,
          entryIdentities,
        );
      }
      const reading = readReferenceStrategy(
        result,
        identities,
        template,
        marks,
        form.metadataPaths,
      );
      identities = reading.identities;
      marks = reading.marks;
      return {
        ...reading,
        result,
        previous: isLoad ? undefined : previous,
        callArguments: form.takeCalls?.() ?? [],
        warnings: readReferenceWarnings(previous, result, member),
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
          marks,
          form.metadataPaths,
        )
      : steps[0];
    const callArguments = isBatch
      ? (form.takeCalls?.() ?? [])
      : steps[0].callArguments;
    const budget = steps.flatMap(({ result }) =>
      readReferenceBudgets(result, template),
    );
    return { operation, entry, steps, final, delivered, callArguments, budget };
  });
}
