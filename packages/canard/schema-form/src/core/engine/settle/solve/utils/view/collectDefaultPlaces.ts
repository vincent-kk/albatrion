import { equals } from '@winglet/common-utils/object';

import type { InstanceId } from '../../../types/address';
import type {
  DefaultPlace,
  LatentDefaultPlace,
} from '../../../types/solvedState';
import type {
  LoadProtection,
  ReadProtectionTypes,
} from '../../../types/sourceState';
import { fillProtectedValue } from '../../../utils/loadProtection/fillProtectedValue';
import { isLoadScope } from '../../../utils/loadProtection/isLoadScope';
import { readProtectedValue } from '../../../utils/loadProtection/readProtectedValue';
import { isModelValue } from '../../../utils/readings/isModelValue';
import { readOutput } from '../../../utils/readings/readOutput';
import type { ProjectedField } from '../../types/projectedField';
import { readSelectedDefault } from '../selection/readSelectedDefault';
import { isEmptyDefaultPlace } from './isEmptyDefaultPlace';
import { readProjectedRawSource } from './readProjectedRawSource';

/**
 * Identify selected and potential default-capable slots for the reaction chooser.
 * @param root - Complete field layout, including latent alternatives
 * @param instances - Canonical lifetime bindings by stable slot
 * @param readTypes - Selected kinds at concrete field addresses
 * @param load - Optional protected scope for compound default fills
 * @returns Selected and latent places, and formulas held by load defaults or protection
 */
export const collectDefaultPlaces = (
  root: ProjectedField,
  instances: ReadonlyMap<string, InstanceId>,
  readTypes: ReadProtectionTypes,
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
  const pending = [root];
  for (const field of pending) {
    pending.push(...field.children);
    if (field.template.kind === 'virtual') continue;
    const { slot, path } = field.source;
    if (
      isLoadScope(load, path) &&
      (field.defaultChoice?.rule.value !== undefined ||
        (field.derivedChoice?.value !== undefined &&
          readProtectedValue(load, path, readTypes) !== undefined))
    )
      heldLoadFormulaSlots.add(slot);
    const instance = instances.get(slot);
    const isEmpty = isEmptyDefaultPlace(field, load);
    if (
      field.declarations.some(
        (declaration) =>
          readSelectedDefault([declaration])?.value !== undefined,
      ) &&
      (field.isLive || !potential.has(slot))
    )
      potential.set(slot, { path, slot, instance, isEmpty });
    if (!field.isLive || !isEmpty || instance === undefined || seen.has(slot))
      continue;
    if (!field.defaultChoice) continue;
    const { rule: choice, target: candidate } = field.defaultChoice;
    if (choice.value === undefined || !isModelValue(choice.value)) continue;
    const schemaPath = choice.schemaPath;
    const isLoading = load !== undefined && isLoadScope(load, path);
    const fill = isLoading
      ? fillProtectedValue(
          load,
          path,
          choice.value,
          field.template,
          readTypes,
          {
            readCurrent: () => readProjectedRawSource(field),
          },
        )
      : { value: choice.value };
    const published = readOutput(root.output, field.pointer);
    const isEffective =
      fill.value !== undefined && !equals(fill.value, published);
    seen.add(slot);
    selected.push({
      rule: { instance, declaration: schemaPath, schemaPath },
      path,
      slot,
      value: fill.value === undefined ? choice.value : fill.value,
      initial: fill.supplied,
      order: candidate.order,
      preorder: candidate.id,
      arrayPositions: path.filter((token) => typeof token === 'number'),
      isEffective,
    });
  }
  return { selected, latent: [...potential.values()], heldLoadFormulaSlots };
};
