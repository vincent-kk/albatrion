import { FieldNodeWriteKind } from '../../../../types/value';
import type { FieldPath } from '../../../types/address';
import type { SettlementInput } from '../../../types/operation';
import type { PreparedOperation } from '../../../types/preparedOperation';
import type { SettlementState } from '../../../types/settlementState';
import type { LoadProtection } from '../../../types/sourceState';
import { readLoadOrigin } from '../../../utils/readings/readLoadOrigin';
import { isModelValue } from '../../../utils/readings/isModelValue';
import { isWithinPath } from '../../../utils/readings/isWithinPath';
import { readPathValue } from '../../../utils/readings/readPathValue';
import { StoreOverlay } from '../../../utils/sources/StoreOverlay';
import { markItemInput } from '../../../utils/sources/markItemInput';
import { readStorageTemplates } from '../../../utils/sources/readStorageTemplates';
import { callerWrite } from '../../../utils/writes/callerWrite';
import { copyCallerInput } from '../../../utils/writes/copyCallerInput';
import { planArrayWrites } from '../arrays/planArrayWrites';
import { boundSuppliedInput } from '../budget/boundSuppliedInput';
import { replaceOriginalLayout } from '../load/replaceOriginalLayout';
import { resolveWritePath } from '../writes/resolveWritePath';

/**
 * Resolve caller inputs and choose the operation's load scope, without executing a Solve.
 * @param state - Persistent form at the public call site
 * @param input - One normalized operation request
 * @returns Caller step, scoped baseline and caller-only state versions
 */
export function prepareOperation(
  state: SettlementState,
  input: SettlementInput,
): PreparedOperation {
  const option =
    input.kind === 'write' ? input.write.origin.option : input.option;
  const published = state.diagnostic ?? state.baseline;
  const read = (path: FieldPath) => readPathValue(published.output, path);
  const context =
    input.kind === 'context'
      ? input.context
      : input.kind === 'load'
        ? (input.context ?? state.context)
        : state.context;
  const sources = new StoreOverlay(state.sources);
  const plan: PreparedOperation = {
    option,
    sources,
    context,
    baseline: state.baseline,
    loadSnapshot: state.loadSnapshot,
    originalLayout: state.originalLayout,
    writes: [],
  };
  if (input.kind === 'write') return { ...plan, writes: [input.write] };
  if (input.kind === 'context') return plan;
  if (input.kind === 'array')
    return {
      ...plan,
      ...planArrayWrites(state, input.target, sources, input.operation, option),
    };
  if (input.kind === 'update') {
    const binding = resolveWritePath(
      state.blueprint,
      sources,
      state.baseline,
      read,
      input.target,
    )?.at(-1);
    if (!binding) return plan;
    const { source } = binding;
    const reading =
      source.instance === undefined
        ? undefined
        : (published.fields.get(source.instance) ??
          state.baseline.fields.get(source.instance));
    return {
      ...plan,
      writes: [
        callerWrite(
          input.target,
          copyCallerInput(
            input.update(reading?.value),
            state.blueprint.root,
            source.path,
          ),
          option,
        ),
      ],
    };
  }
  const root = state.blueprint.root;
  const bounded =
    input.kind === 'load' && isModelValue(input.value, true)
      ? boundSuppliedInput(root, input.value)
      : undefined;
  let scopes: readonly FieldPath[] = [[]];
  let values = [bounded?.value];
  let originalLayout = plan.originalLayout;
  if (input.kind === 'reset') {
    const binding = resolveWritePath(
      state.blueprint,
      sources,
      state.baseline,
      read,
      input.target,
    )?.at(-1);
    if (
      !binding ||
      binding.source.instance === undefined ||
      !state.baseline.fields.has(binding.source.instance)
    )
      return plan;
    const { path } = binding.source;
    scopes =
      binding.template.kind === 'virtual'
        ? (binding.template.fields ?? []).map((field) => [
            ...path.slice(0, -1),
            field,
          ])
        : [path];
    values = scopes.map((scope) =>
      readLoadOrigin(state.loadSnapshot, state.originalLayout, scope).value,
    );
  }
  for (const scope of scopes)
    originalLayout = replaceOriginalLayout(originalLayout, scope, undefined);
  for (const source of state.sources.values()) {
    if (!scopes.some((scope) => isWithinPath(scope, source.path))) continue;
    if (input.kind === 'load' || source.instance === undefined) {
      sources.set(source.slot, undefined);
      continue;
    }
    const { isCurrentItemFold: _current, ...unbound } = source;
    const parent =
      source.parentSlot === undefined
        ? undefined
        : state.sources.get(source.parentSlot);
    sources.set(
      source.slot,
      markItemInput(parent && readStorageTemplates(root, parent.path), {
        ...unbound,
        value: undefined,
        rawContainer: undefined,
        object: undefined,
        array: undefined,
      }),
    );
  }
  const load: LoadProtection = {
    scopes,
    anchors: scopes.map((path, index) => ({
      source: { slot: '', path, value: values[index], template: root.id },
      origin: { kind: 'input' },
    })),
  };
  const fields = new Map(
    [...state.baseline.fields].filter(
      ([, reading]) =>
        !scopes.some((scope) => isWithinPath(scope, reading.path)),
    ),
  );
  const baseline = { ...state.baseline, fields };
  return {
    ...plan,
    baseline,
    load,
    recursiveInputRefusal: bounded?.refusedPath,
    loadSnapshot: input.kind === 'load' ? values[0] : plan.loadSnapshot,
    originalLayout,
    writes: scopes.map((path, index) =>
      callerWrite({ path }, values[index], option, FieldNodeWriteKind.Load),
    ),
  };
}
