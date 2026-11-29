import type { ConditionProvider } from '../../../../__tests__/step-reference/compileCondition';
import { compileSchema } from '../../../../__tests__/step-reference/compileSchema';
import { createSlot } from '../../../../__tests__/step-reference/createSlot';
import { formContext } from '../../../../__tests__/step-reference/formContext';
import { copyWriteInput } from '../../../../__tests__/step-reference/settleInput/copyWriteInput';
import type {
  Operation,
  Schema,
  State,
} from '../../../../__tests__/step-reference/types';
import { writeSource } from '../../../../__tests__/step-reference/writeSource';

/**
 * Stop after the reference has installed a load's caller data.
 * @param schema - Same schema later passed to both pure calculations
 * @param operation - Initial load carrying raw data and optional form settings
 * @param provider - Predicate compiler used by the reference
 * @returns Reference storage immediately before the first Solve
 */
export const prepareReferenceLoad = (
  schema: Schema,
  operation: Extract<Operation, { kind: 'load' }>,
  provider?: ConditionProvider,
): State => {
  const template = compileSchema(schema, provider);
  let nextInstance = 0;
  const allocate = () => nextInstance++;
  const lineage = new Map();
  const sources = createSlot(template, allocate, lineage);
  const loadSnapshot = copyWriteInput(operation.value, template);
  writeSource(
    sources,
    template,
    { path: '', value: loadSnapshot },
    { before: new Map(), allocate, lineage },
  );
  return {
    sources,
    nextInstance,
    memory: { keys: new Map(), marks: new Set() },
    committed: new Map(),
    context: formContext(operation.context),
    loadSnapshot,
    disableAutomaticWrites:
      operation.automatic === undefined
        ? operation.disableAutomaticWrites
        : operation.automatic === 'off',
  };
};
