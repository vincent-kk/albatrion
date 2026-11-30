import { equals } from '@winglet/common-utils/object';

import type { InstanceId } from '../../../types/address';
import type {
  DefaultPlace,
  LatentDefaultPlace,
} from '../../../types/solvedState';
import type { LoadProtection } from '../../../types/sourceState';
import { fillProtectedValue } from '../../../utils/loadProtection/fillProtectedValue';
import { isLoadScope } from '../../../utils/loadProtection/isLoadScope';
import { isModelValue } from '../../../utils/readings/isModelValue';
import { readOutput } from '../../../utils/readings/readOutput';
import { readProtectedValue } from '../../../utils/loadProtection/readProtectedValue';
import { itemPositionKey } from '../../../utils/sources/itemPositionKey';
import type { ProjectedField } from '../../types/projectedField';
import { readSelectedDefault } from '../selection/readSelectedDefault';
import { isEmptyDefaultPlace } from './isEmptyDefaultPlace';

/**
 * Identify selected and potential default-capable slots for the reaction chooser.
 * @param root - Complete field layout, including latent alternatives
 * @param instances - Canonical lifetime bindings by stable slot
 * @param load - Optional protected scope for compound default fills
 * @returns Selected fillable places and latent alternatives
 */
export const collectDefaultPlaces = (
  root: ProjectedField,
  instances: ReadonlyMap<string, InstanceId>,
  load?: LoadProtection,
): { selected: DefaultPlace[]; latent: LatentDefaultPlace[] } => {
  const selected: DefaultPlace[] = [];
  const potential = new Map<string, LatentDefaultPlace>();
  const seen = new Set<string>();
  const pending = [root];
  for (const field of pending) {
    pending.push(...field.children);
    const { slot, path, parentSlot } = field.source;
    const index = path.at(-1);
    const itemPosition =
      typeof index === 'number' && parentSlot !== undefined
        ? itemPositionKey(parentSlot, index)
        : undefined;
    const instance = instances.get(slot);
    const isEmpty = isEmptyDefaultPlace(field, load);
    if (
      field.declarations.some(
        (declaration) =>
          readSelectedDefault([declaration])?.value !== undefined,
      ) &&
      (field.isLive || !potential.has(slot))
    )
      potential.set(slot, { path, slot, itemPosition, instance, isEmpty });
    if (!field.isLive || !isEmpty || instance === undefined || seen.has(slot))
      continue;
    const choice = readSelectedDefault(field.selected);
    const candidate = field.declarations.find(
      ({ role }) => role === 'declaration',
    );
    if (
      !choice ||
      choice.value === undefined ||
      !isModelValue(choice.value) ||
      !candidate
    )
      continue;
    const schemaPath = choice.schemaPath;
    const isLoading = load !== undefined && isLoadScope(load, path);
    const filled = isLoading
      ? fillProtectedValue(load, path, choice.value, field.template)
      : choice.value;
    const published = readOutput(root.output, field.pointer);
    const isEffective =
      !equals(filled, published) &&
      (!isLoading || !equals(filled, readProtectedValue(load, path)));
    seen.add(slot);
    selected.push({
      rule: { instance, declaration: schemaPath, schemaPath },
      path,
      slot,
      itemPosition,
      value: choice.value,
      order: candidate.order,
      preorder: candidate.id,
      arrayPositions: path.filter((token) => typeof token === 'number'),
      isEffective,
    });
  }
  return { selected, latent: [...potential.values()] };
};
