import { FormErrorCode } from '@/schema-form/errors';
import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import { throwBlueprintError } from '../../../../compile';
import type { FieldNodeRecord } from '../../../../../structures/record';
import { readDeclarationIds } from '../../reflect';
import { buildGraphInput } from './buildGraphInput';
import { buildGuard } from './buildGuard';
import { createCalculator } from './createCalculator';
import type { EngineBinding } from '../../../structures/binding/types/engineBinding';

/**
 * Compile the root's engine and bind its prepared record before the first operation.
 * @param root - Newly constructed root whose runtime has the validated Blueprint.
 * @throws JSONSchemaError with the first unsupported feature when the engine cannot serve the form.
 */
export function attachEngineBinding<Self extends FieldNodeRecord<Self>>(
  root: Self,
): void {
  const runtime = root.runtime;
  const engine = createCalculator(buildGraphInput(runtime.blueprint), {
    initialData: runtime.loadSnapshot,
    readContext: () => runtime.context,
    guard: buildGuard(runtime.blueprint, runtime.validator),
  });
  if ('unsupported' in engine)
    throwBlueprintError(FormErrorCode.UnknownJsonSchema, $.Fragment, {
      refusal: engine.unsupported,
      guidance: 'not served by the engine yet',
    });
  const state: EngineBinding<Self> = {
    engine,
    binding: {
      records: new Map([[engine.rootRef, root]]),
      refs: new WeakMap([[root, engine.rootRef]]),
      schemas: new WeakMap(),
      readings: new Map(),
    },
  };
  runtime.settlementState = state;
  runtime.refuseSettlementCallbackWrite = (path) =>
    engine.refuseCallbackWrite(path);
  runtime.readHeldConditions = (node) => {
    const ref = state.binding.refs.get(node);
    return ref === undefined ? [] : engine.readHeldConditions(ref);
  };
  runtime.readPlacedDeclarationIds = (node) => {
    const ref = state.binding.refs.get(node);
    const placed =
      ref === undefined ? undefined : engine.readPlacedContributions(ref);
    return placed && readDeclarationIds(placed);
  };
}
