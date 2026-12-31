import {
  CONTAINER_KIND_MASK,
  foldAllowedTypes,
} from '../../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import type { VariantGroup } from './groupVariantTypes';

/** Tell whether a node would be an object and a list. */
export const holdsBothContainers = ({
  allowed,
}: Pick<VariantGroup, 'allowed'>): boolean =>
  (foldAllowedTypes(allowed) & CONTAINER_KIND_MASK) === CONTAINER_KIND_MASK;
