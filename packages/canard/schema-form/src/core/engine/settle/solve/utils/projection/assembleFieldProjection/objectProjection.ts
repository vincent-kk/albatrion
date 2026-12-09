import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { ModelValue } from '../../../../types/modelData';
import type { ModelObject } from '../../../types/modelObject';
import type { ProjectedField } from '../../../types/projectedField';
import type { ObjectRoutes } from './objectRoutes';

/** Source and contribution coordinates for one public object version. */
export interface ObjectProjection {
  /** Accepted source for undeclared, opaque extras. */
  readonly extras: ModelObject | undefined;
  /** Canonical ordered binding indexes shared through repairs. */
  readonly routes: ObjectRoutes;
  /** Child contributions of this version before its object is observed. */
  readonly childAt: (ordinal: number) => ProjectedField | undefined;
}

/**
 * Read one named contribution or an undeclared own value at its stored address.
 * @param object - Current ordered object projection
 * @param name - An unescaped own property name
 * @returns The selected child for a further projection read, or the opaque value
 */
export function readObjectContribution(
  { childAt, extras, routes }: ObjectProjection,
  name: string,
): { readonly child: ProjectedField } | { readonly value: ModelValue } {
  const positions = routes.positions.get(name) ?? [];
  for (let offset = positions.length - 1; offset >= 0; offset--) {
    const child = childAt(positions[offset]);
    if (!child?.isLive) continue;
    if (routes.declared.has(name) || routes.priority.has(name)) return { child };
    return { value: undefined };
  }
  return {
    value: !routes.declared.has(name) && extras &&
      (routes.priority.has(name)
        ? hasOwnProperty(extras, name)
        : Object.prototype.propertyIsEnumerable.call(extras, name))
      ? extras[name]
      : undefined,
  };
}
