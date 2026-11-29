import { referenceAction } from '../../../../__tests__/differential-probe/reference/referenceAction';
import type { ProbeForm } from '../../../../__tests__/differential-probe/types';
import { ajvConditionProvider } from '../../../../__tests__/step-reference/ajvConditionProvider';
import type { step } from '../../../../__tests__/step-reference/step';

/** Synchronous predicate compiler used by the differential probe. */
const conditionProvider = ajvConditionProvider();

/**
 * Run the probe's unmodified input history through the instrumented reference.
 * @param form - One form and its canonical probe operations.
 * @param run - Reference entry with reaction observation installed.
 */
export function playProbeForm(form: ProbeForm, run: typeof step): void {
  let result = run(
    form.schema,
    undefined,
    { kind: 'load', value: form.data, context: form.context },
    { conditionProvider },
  );
  for (const operation of form.operations ?? []) {
    const { inactiveResolver } = form;
    const reading =
      inactiveResolver && result.readings.get(inactiveResolver.path);
    const switches = {
      conditionProvider,
      inactiveResolvers:
        reading && inactiveResolver
          ? new Map([[reading.instance, [inactiveResolver.resolve]]])
          : undefined,
    };
    const action =
      'kind' in operation && operation.kind === 'batch'
        ? { ...operation, writes: operation.writes.map(referenceAction) }
        : 'kind' in operation && operation.kind === 'reload-output'
          ? { kind: 'load' as const, value: result.readings.get('')?.output }
          : referenceAction(operation);
    result = run(form.schema, result.state, action, switches);
  }
}
