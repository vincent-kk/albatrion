// Frozen for judge W from src/core/engine/settle/solve/utils/view/collectDefaultPlaces.ts at 544b08ba1.
import type { BlueprintNode } from '@/schema-form/core/engine/blueprint';
import type { InstanceId } from '@/schema-form/core/engine/settle/types/address';
import type { InputCopyState } from '@/schema-form/core/engine/settle/types/inputCopyState';
import type { ModelValue } from '@/schema-form/core/engine/settle/types/modelData';
import type {
  DefaultPlace,
  LatentDefaultPlace,
} from '@/schema-form/core/engine/settle/types/solvedState';
import type {
  LoadProtection,
  ReadProtectionTypes,
} from '@/schema-form/core/engine/settle/types/sourceState';
import { boundSuppliedInput } from '../../../utils/loadProtection/boundSuppliedInput';
import { fillProtectedValue } from '../../../utils/loadProtection/fillProtectedValue';
import { isLoadScope } from '../../../utils/loadProtection/isLoadScope';
import type { InitialPortions } from '@/schema-form/core/engine/settle/utils/loadProtection/readInitialPortions';
import { readInitialPortions } from '../../../utils/loadProtection/readInitialPortions';
import { readProtectedValue } from '../../../utils/loadProtection/readProtectedValue';
import { readOutput } from '../../../utils/readings/readOutput';
import { CYCLIC_INPUT, copyCallerInput } from '../../../utils/writes/copyCallerInput';
import { isEqualWrite } from '../../../utils/writes/isEqualWrite';
import type { DefaultProjection } from '@/schema-form/core/engine/settle/solve/types/defaultProjection';
import { isEmptyDefaultPlace } from './isEmptyDefaultPlace';
import { readProjectedRawSource } from './readProjectedRawSource';

/**
 * Identify selected and potential default-capable slots for the reaction chooser.
 * @param root - Pruned default layout with ancestors needed for protected load reads
 * @param output - Root output of the same solution
 * @param instances - Canonical lifetime bindings by stable slot
 * @param readTypes - Selected kinds at concrete field addresses
 * @param inputTemplate - Authored root used to copy recognized default edges
 * @param inputState - Published layouts and stored bindings for this solution
 * @param load - Optional protected scope for compound default fills
 * @returns Selected and latent places, and formulas held by load defaults or protection
 */
export const collectDefaultPlaces = (
  root: DefaultProjection | undefined,
  output: ModelValue,
  instances: Pick<ReadonlyMap<string, InstanceId>, 'get'>,
  readTypes: ReadProtectionTypes,
  inputTemplate: BlueprintNode,
  inputState: InputCopyState,
  load?: LoadProtection,
): {
  selected: DefaultPlace[];
  latent: LatentDefaultPlace[];
  heldLoadFormulaSlots: Set<string>;
} => {
  const selected: DefaultPlace[] = [];
  const potential = new Map<string, LatentDefaultPlace>();
  const heldLoadFormulaSlots = new Set<string>();
  const seen = new Set<string>();
  const pending: { field: DefaultProjection; carried?: InitialPortions }[] = root
    ? [{ field: root }]
    : [];
  for (const { field, carried } of pending) {
    const { slot, path } = field.source;
    const isVirtual = field.template.kind === 'virtual';
    const isLoading =
      !isVirtual && load !== undefined && isLoadScope(load, path);
    const initial = isLoading
      ? readInitialPortions(load, path, readTypes, carried)
      : undefined;
    for (const child of field.children)
      pending.push({ field: child, carried: isVirtual ? carried : initial });
    if (isVirtual) continue;
    if (
      isLoading &&
      (field.defaultChoice?.rule.value !== undefined ||
        (field.hasSelectedFormula &&
          readProtectedValue(load, path, readTypes) !== undefined))
    )
      heldLoadFormulaSlots.add(slot);
    const instance = instances.get(slot);
    const isEmpty = isEmptyDefaultPlace(field, load);
    if (
      field.hasPotentialDefault &&
      (field.isLive || !potential.has(slot))
    )
      potential.set(slot, { path, slot, instance, isEmpty });
    if (!field.isLive || !isEmpty || instance === undefined || seen.has(slot))
      continue;
    if (!field.defaultChoice) continue;
    const { rule: choice, target: candidate } = field.defaultChoice;
    if (choice.value === undefined) continue;
    const schemaPath = choice.schemaPath;
    let prepared:
      | Pick<
          DefaultPlace,
          'value' | 'initial' | 'isEffective' | 'recursiveInputRefusal'
        >
      | undefined;
    const prepare = () => {
      if (prepared) return prepared;
      const copied = copyCallerInput(
        choice.value,
        inputTemplate,
        path,
        inputState,
      );
      if (copied === CYCLIC_INPUT)
        return (prepared = {
          value: copied,
          isEffective:
            !isLoading ||
            field.strategy !== 'terminal' ||
            readProtectedValue(load, path, readTypes) === undefined,
        });
      const { value, refusedPath } = boundSuppliedInput(
        field.template,
        copied,
        path,
        true,
      );
      if (value === undefined)
        throw new TypeError('Expected a defined default value');
      const fill = isLoading
        ? fillProtectedValue(
            load,
            path,
            value,
            field.template,
            readTypes,
            {
              readCurrent: () =>
                field.rawSource && readProjectedRawSource(field.rawSource),
            },
            initial,
          )
        : { value };
      const published = readOutput(output, field.pointer);
      return (prepared = {
        value: fill.value === undefined ? value : fill.value,
        initial: fill.supplied,
        ...(refusedPath && { recursiveInputRefusal: refusedPath }),
        isEffective:
          fill.value !== undefined &&
          (refusedPath !== undefined ||
            !isEqualWrite(published, fill.value, field.isMisfit)),
      });
    };
    seen.add(slot);
    selected.push({
      rule: { instance, declaration: schemaPath, schemaPath },
      path,
      slot,
      get value() {
        return prepare().value;
      },
      isValueCopied: true,
      get initial() {
        return prepare().initial;
      },
      get recursiveInputRefusal() {
        return prepare().recursiveInputRefusal;
      },
      order: candidate.order,
      preorder: candidate.id,
      arrayPositions: path.filter((token) => typeof token === 'number'),
      get isEffective() {
        return prepare().isEffective;
      },
    });
  }
  return { selected, latent: [...potential.values()], heldLoadFormulaSlots };
};
