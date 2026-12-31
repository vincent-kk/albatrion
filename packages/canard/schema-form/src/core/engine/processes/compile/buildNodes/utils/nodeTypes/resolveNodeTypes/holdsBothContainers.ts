import {
  CONTAINER_KIND_MASK,
  foldAllowedTypes,
} from '../../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import type { VariantGroup } from './groupVariantTypes';

/** Tell whether a node would be an object and a list. */
export const holdsBothContainers = ({
  allowedTypes,
}: Pick<VariantGroup, 'allowedTypes'>): boolean =>
  (foldAllowedTypes(allowedTypes) & CONTAINER_KIND_MASK) === CONTAINER_KIND_MASK;
