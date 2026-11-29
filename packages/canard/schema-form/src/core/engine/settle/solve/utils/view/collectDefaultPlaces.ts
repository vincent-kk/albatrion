import { equals } from '@winglet/common-utils/object';

import type { InstanceId } from '../../../types/address';
import type {
  DefaultPlace,
  LatentDefaultPlace,
} from '../../../types/solvedState';
import type { ProjectedField } from '../../types/projectedField';
import { readSelectedDefault } from '../selection/readSelectedDefault';
import { isModelValue } from '../source/isModelValue';
import { isEmptyDefaultPlace } from './isEmptyDefaultPlace';

/**
 * Identify selected and potential default-capable slots for the reaction chooser.
 * @param root - Complete field layout, including latent alternatives
 * @param instances - Canonical lifetime bindings by stable slot
 * @returns Selected fillable places and latent alternatives
 */
export const collectDefaultPlaces = (
  root: ProjectedField,
  instances: ReadonlyMap<string, InstanceId>,
): { selected: DefaultPlace[]; latent: LatentDefaultPlace[] } => {
  const selected: DefaultPlace[] = [];
  const potential = new Map<string, LatentDefaultPlace>();
  const seen = new Set<string>();
  const pending = [root];
  for (const field of pending) {
    pending.push(...field.children);
    const { slot, path } = field.source;
    const instance = instances.get(slot);
    const isEmpty = isEmptyDefaultPlace(field);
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
    seen.add(slot);
    selected.push({
      rule: { instance, declaration: schemaPath, schemaPath },
      path,
      slot,
      value: choice.value,
      order: candidate.order,
      preorder: candidate.id,
      arrayPositions: path.filter((token) => typeof token === 'number'),
      isEffective: !equals(choice.value, field.output),
    });
  }
  return { selected, latent: [...potential.values()] };
};
