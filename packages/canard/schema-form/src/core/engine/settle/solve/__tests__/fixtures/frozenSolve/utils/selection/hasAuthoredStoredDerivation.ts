import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { AuthoredStoredDeclaration } from './authoredStoredDeclaration';

/**
 * Check derived writes addressed by an owning schema or its virtual groups.
 * @param declaration - Parent contributor, with fragment ownership identified.
 * @param token - Typed address of the child.
 * @param declaresChild - Whether this same contributor declares the child edge.
 * @returns Whether the parent contributor addresses a derived rule to the child.
 */
export function hasAuthoredStoredDerivation(
  { schema, isFragment }: AuthoredStoredDeclaration,
  token: string | number,
  declaresChild: boolean,
): boolean {
  const { controls, options } = schema;
  if (
    isFragment &&
    declaresChild &&
    isPlainObject(controls) &&
    controls.derived !== undefined
  )
    return true;
  if (typeof token !== 'string') return false;
  const names = [token];
  if (isPlainObject(options) && isPlainObject(options.virtual))
    for (const [name, view] of Object.entries(options.virtual))
      if (
        isPlainObject(view) &&
        isArray(view.fields) &&
        view.fields.includes(token)
      ) {
        if (isPlainObject(view.controls) && view.controls.derived !== undefined)
          return true;
        names.push(name);
      }
  return (
    isPlainObject(controls) &&
    isArray(controls.fields) &&
    controls.fields.some((entry) => {
      if (
        !isPlainObject(entry) ||
        !isPlainObject(entry.controls) ||
        entry.controls.derived === undefined
      )
        return false;
      const { targets } = entry;
      return isArray(targets) && names.some((name) => targets.includes(name));
    })
  );
}
